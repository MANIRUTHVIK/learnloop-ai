import { eq, inArray, isNotNull, and } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { embedChunks } from "@/lib/ai/embeddings";
import type { ExtractedSection } from "./extract";
import { chunkDocumentSections } from "./chunker";
import { extractDocumentTopics } from "./topics";
import { logger } from "@/lib/logger";

export async function processDocumentIntelligence(params: {
  documentId: string;
  title: string;
  fullText: string;
  sections: ExtractedSection[];
}) {
  const db = getDb();

  await db
    .update(documents)
    .set({
      processingStatus: "processing",
      processingError: null,
      updatedAt: new Date(),
    })
    .where(eq(documents.id, params.documentId));

  try {
    // 1. Chunk sections while preserving page/section references
    const chunks = await chunkDocumentSections(params.sections);
    if (chunks.length === 0) {
      throw new Error("Document produced no text chunks to process.");
    }
    logger.info("Document Ingest", "Starting document intelligence pipeline", {
      documentId: params.documentId,
      chunkCount: chunks.length,
    });

    // 2. Reuse existing embeddings for unchanged chunk contentHashes
    const uniqueHashes = Array.from(new Set(chunks.map((c) => c.contentHash)));
    const existingEmbeddings = new Map<string, number[]>();

    if (uniqueHashes.length > 0) {
      const cachedRows = await db
        .select({
          contentHash: documentChunks.contentHash,
          embedding: documentChunks.embedding,
        })
        .from(documentChunks)
        .where(
          and(
            inArray(documentChunks.contentHash, uniqueHashes),
            isNotNull(documentChunks.embedding)
          )
        );

      for (const row of cachedRows) {
        if (row.embedding && !existingEmbeddings.has(row.contentHash)) {
          existingEmbeddings.set(row.contentHash, row.embedding);
        }
      }
    }

    // 3. Embed only missing chunks using Gemini (768 dims, with backoff retry)
    const missingHashes: string[] = [];
    const missingTexts: string[] = [];
    for (const hash of uniqueHashes) {
      if (!existingEmbeddings.has(hash)) {
        const sampleChunk = chunks.find((c) => c.contentHash === hash);
        if (sampleChunk) {
          missingHashes.push(hash);
          missingTexts.push(sampleChunk.content);
        }
      }
    }

    if (missingTexts.length > 0) {
      const newVectors = await embedChunks(missingTexts);
      for (let i = 0; i < missingHashes.length; i++) {
        existingEmbeddings.set(missingHashes[i], newVectors[i]);
      }
    }

    // 4. Persist chunks + vectors (clear any previous partial chunks on retry)
    await db
      .delete(documentChunks)
      .where(eq(documentChunks.documentId, params.documentId));

    await db.insert(documentChunks).values(
      chunks.map((chunk) => ({
        documentId: params.documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        contentHash: chunk.contentHash,
        pageNumber: chunk.pageNumber,
        sectionTitle: chunk.sectionTitle,
        embedding: existingEmbeddings.get(chunk.contentHash)!,
      }))
    );

    // 5. Extract structured topics, subtopics, and key definitions
    const outline = await extractDocumentTopics({
      title: params.title,
      fullText: params.fullText,
    });

    await db
      .delete(topics)
      .where(eq(topics.documentId, params.documentId));

    for (const topic of outline.topics) {
      const [insertedParent] = await db
        .insert(topics)
        .values({
          documentId: params.documentId,
          name: topic.name,
          description: topic.description,
          keyDefinitions: topic.keyDefinitions,
        })
        .returning({ id: topics.id });

      if (topic.subtopics.length > 0) {
        await db.insert(topics).values(
          topic.subtopics.map((sub) => ({
            documentId: params.documentId,
            parentTopicId: insertedParent.id,
            name: sub.name,
            description: sub.description,
            keyDefinitions: sub.keyDefinitions,
          }))
        );
      }
    }

    // 6. Mark completed
    await db
      .update(documents)
      .set({
        processingStatus: "completed",
        processingError: null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, params.documentId));

    logger.info("Document Ingest", "Document processing completed", {
      documentId: params.documentId,
      chunkCount: chunks.length,
      topicCount: outline.topics.length,
    });

    return {
      chunkCount: chunks.length,
      topicCount: outline.topics.length,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Document processing failed.";

    logger.error("Document Ingest", "Document processing failed", error, {
      documentId: params.documentId,
    });

    await db
      .update(documents)
      .set({
        processingStatus: "failed",
        processingError: message,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, params.documentId));

    throw error;
  }
}
