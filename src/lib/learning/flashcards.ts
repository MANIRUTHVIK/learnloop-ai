import { z } from "zod";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  documents,
  documentChunks,
  flashcards,
  revisionSchedule,
  topics,
} from "@/db/schema";
import { generateStructuredWithFallback } from "@/lib/ai/router";
import { embedQuery } from "@/lib/ai/embeddings";

const generatedFlashcardSchema = z.object({
  flashcards: z
    .array(
      z.object({
        question: z.string().min(5),
        answer: z.string().min(1),
        explanation: z.string().optional().default(""),
        difficulty: z.enum(["easy", "medium", "hard"]),
        sourceReference: z.string().min(1),
        topicName: z.string().min(1),
      })
    )
    .min(1),
});

export async function generateFlashcardsFromDocument(params: {
  userId: string;
  documentId: string;
  topicId?: string;
  count: number;
  difficulty: "easy" | "medium" | "hard" | "mixed";
}) {
  const db = getDb();

  const [doc] = await db
    .select({ id: documents.id, title: documents.title })
    .from(documents)
    .where(
      and(
        eq(documents.id, params.documentId),
        eq(documents.userId, params.userId)
      )
    )
    .limit(1);

  if (!doc) {
    throw new Error("Document not found.");
  }

  const docTopics = await db
    .select({
      id: topics.id,
      name: topics.name,
      description: topics.description,
    })
    .from(topics)
    .where(eq(topics.documentId, doc.id));

  let selectedTopic: (typeof docTopics)[number] | undefined;
  if (params.topicId) {
    selectedTopic = docTopics.find((t) => t.id === params.topicId);
    if (!selectedTopic) {
      throw new Error("Selected topic not found in this document.");
    }
  }

  // Retrieve relevant chunks (semantic search if topic is specified, otherwise ordered chunks)
  let chunks: Array<{
    content: string;
    pageNumber: number | null;
    sectionTitle: string | null;
  }> = [];

  if (selectedTopic) {
    const queryVec = await embedQuery(
      `${selectedTopic.name}: ${selectedTopic.description || ""}`
    );
    const vecLiteral = `[${queryVec.join(",")}]`;
    chunks = await db
      .select({
        content: documentChunks.content,
        pageNumber: documentChunks.pageNumber,
        sectionTitle: documentChunks.sectionTitle,
      })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, doc.id))
      .orderBy(sql`${documentChunks.embedding} <=> ${vecLiteral}::vector`)
      .limit(10);
  } else {
    chunks = await db
      .select({
        content: documentChunks.content,
        pageNumber: documentChunks.pageNumber,
        sectionTitle: documentChunks.sectionTitle,
      })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, doc.id))
      .orderBy(asc(documentChunks.chunkIndex))
      .limit(12);
  }

  if (chunks.length === 0) {
    throw new Error(
      "This document has no processed text chunks yet. Please process it first."
    );
  }

  const contextBlock = chunks
    .map((c, idx) => {
      const ref =
        c.sectionTitle ||
        (c.pageNumber ? `Page ${c.pageNumber}` : `Section ${idx + 1}`);
      return `[${ref}]\n${c.content}`;
    })
    .join("\n\n---\n\n");

  const topicList = docTopics.map((t) => t.name).join(", ");
  const difficultyInstruction =
    params.difficulty === "mixed"
      ? "a balanced mix of easy, medium, and hard"
      : `${params.difficulty}`;

  const { data, provider } = await generateStructuredWithFallback({
    schema: generatedFlashcardSchema,
    system:
      "You are an expert educator creating high-retention study flashcards. Base every flashcard strictly on the provided study excerpts. Include concise, accurate answers, helpful explanations, and the exact sourceReference (e.g. Page 3 or Slide 2) from the excerpt headers.",
    prompt: `Document: ${doc.title}
${selectedTopic ? `Focus Topic: ${selectedTopic.name}` : `Available Topics: ${topicList || "General"}`}
Generate exactly ${params.count} flashcards with ${difficultyInstruction} difficulty.

Study Excerpts:
${contextBlock}`,
    temperature: 0.3,
  });

  const topicByName = new Map(
    docTopics.map((t) => [t.name.trim().toLowerCase(), t.id])
  );

  const inserted = await db
    .insert(flashcards)
    .values(
      data.flashcards.slice(0, params.count).map((fc) => ({
        userId: params.userId,
        documentId: doc.id,
        topicId:
          selectedTopic?.id ??
          topicByName.get(fc.topicName.trim().toLowerCase()) ??
          docTopics[0]?.id ??
          null,
        question: fc.question,
        answer: fc.answer,
        explanation: fc.explanation || null,
        difficulty: fc.difficulty,
        sourceReference: `${doc.title} (${fc.sourceReference})`,
      }))
    )
    .returning();

  if (inserted.length > 0) {
    await db.insert(revisionSchedule).values(
      inserted.map((card) => ({
        userId: params.userId,
        flashcardId: card.id,
        nextReviewAt: new Date(),
      }))
    );
  }

  return { flashcards: inserted, provider };
}
