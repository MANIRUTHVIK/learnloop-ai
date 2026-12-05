import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { createRouteLogger } from "@/lib/logger";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const [doc] = await db
    .select({
      id: documents.id,
      title: documents.title,
      originalFilename: documents.originalFilename,
      mimeType: documents.mimeType,
      fileSize: documents.fileSize,
      pageCount: documents.pageCount,
      processingStatus: documents.processingStatus,
      processingError: documents.processingError,
      extractedText: documents.extractedText,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, session.userId)))
    .limit(1);

  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const docTopics = await db
    .select()
    .from(topics)
    .where(eq(topics.documentId, doc.id))
    .orderBy(asc(topics.createdAt));

  const [chunkAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(documentChunks)
    .where(eq(documentChunks.documentId, doc.id));

  return NextResponse.json({
    document: doc,
    topics: docTopics,
    chunkCount: chunkAgg?.count ?? 0,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const log = createRouteLogger("DELETE /api/documents/[id]");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const deleted = await db
    .delete(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, session.userId)))
    .returning({ id: documents.id });

  if (deleted.length === 0) {
    log.warn("Document not found for deletion", { documentId: id });
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  log.info("Deleted document", { documentId: id });
  return NextResponse.json({ success: true, id: deleted[0].id });
}
