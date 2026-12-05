import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { documentChunks, documents } from "@/db/schema";
import { embedQuery } from "@/lib/ai/embeddings";

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  pageNumber: number | null;
  sectionTitle: string | null;
  similarity: number;
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  query: string;
  documentId?: string;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const db = getDb();
  const queryVec = await embedQuery(params.query);
  const vecLiteral = `[${queryVec.join(",")}]`;

  const conditions = [
    eq(documents.userId, params.userId),
    isNotNull(documentChunks.embedding),
  ];

  if (params.documentId) {
    conditions.push(eq(documentChunks.documentId, params.documentId));
  }

  const rows = await db
    .select({
      chunkId: documentChunks.id,
      documentId: documentChunks.documentId,
      documentTitle: documents.title,
      content: documentChunks.content,
      pageNumber: documentChunks.pageNumber,
      sectionTitle: documentChunks.sectionTitle,
      similarity: sql<number>`1 - (${documentChunks.embedding} <=> ${vecLiteral}::vector)`,
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documentChunks.documentId, documents.id))
    .where(and(...conditions))
    .orderBy(sql`${documentChunks.embedding} <=> ${vecLiteral}::vector`)
    .limit(params.limit ?? 6);

  return rows;
}
