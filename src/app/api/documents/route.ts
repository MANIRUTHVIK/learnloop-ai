import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { validateDocumentFile } from "@/lib/storage/validation";
import { extractDocumentText } from "@/lib/documents/extract";
import { processDocumentIntelligence } from "@/lib/documents/ingest";
import { createRouteLogger } from "@/lib/logger";

export async function GET() {
  const log = createRouteLogger("GET /api/documents");
  const session = await getSession();
  if (!session) {
    log.warn("Unauthorized documents list request");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();

  const docs = await db
    .select({
      id: documents.id,
      title: documents.title,
      originalFilename: documents.originalFilename,
      mimeType: documents.mimeType,
      fileSize: documents.fileSize,
      pageCount: documents.pageCount,
      processingStatus: documents.processingStatus,
      processingError: documents.processingError,
      createdAt: documents.createdAt,
      topicCount: sql<number>`(select count(*)::int from ${topics} where ${topics.documentId} = ${documents.id})`,
      chunkCount: sql<number>`(select count(*)::int from ${documentChunks} where ${documentChunks.documentId} = ${documents.id})`,
    })
    .from(documents)
    .where(eq(documents.userId, session.userId))
    .orderBy(desc(documents.createdAt));

  log.info("Listed documents", { count: docs.length, userId: session.userId });
  return NextResponse.json({ documents: docs });
}

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/documents");
  const session = await getSession();
  if (!session) {
    log.warn("Unauthorized document upload attempt");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const customTitle = formData.get("title");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a document file to upload." },
        { status: 400 }
      );
    }

    const validation = validateDocumentFile({
      filename: file.name,
      mimeType: file.type,
      fileSize: file.size,
    });

    if (!validation.valid) {
      log.warn("Document validation failed", {
        filename: file.name,
        error: validation.error,
      });
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extracted = await extractDocumentText(buffer, validation.ext);
    const db = getDb();

    // Check for duplicate content for this user
    const [existing] = await db
      .select({ id: documents.id, title: documents.title })
      .from(documents)
      .where(
        and(
          eq(documents.userId, session.userId),
          eq(documents.contentHash, extracted.contentHash)
        )
      )
      .limit(1);

    if (existing) {
      log.warn("Duplicate document upload blocked", {
        existingDocumentId: existing.id,
        filename: file.name,
      });
      return NextResponse.json(
        {
          error: `This document appears to be a duplicate of "${existing.title}".`,
          existingDocumentId: existing.id,
        },
        { status: 409 }
      );
    }

    const title =
      typeof customTitle === "string" && customTitle.trim().length > 0
        ? customTitle.trim()
        : file.name.replace(/\.[^/.]+$/, "");

    const [createdDoc] = await db
      .insert(documents)
      .values({
        userId: session.userId,
        title,
        originalFilename: file.name,
        mimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        extractedText: extracted.fullText,
        contentHash: extracted.contentHash,
        pageCount: extracted.pageCount,
        processingStatus: "pending",
      })
      .returning({ id: documents.id });

    const stats = await processDocumentIntelligence({
      documentId: createdDoc.id,
      title,
      fullText: extracted.fullText,
      sections: extracted.sections,
    });

    log.info("Document uploaded and processed", {
      documentId: createdDoc.id,
      filename: file.name,
      ...stats,
    });

    return NextResponse.json(
      {
        documentId: createdDoc.id,
        title,
        ...stats,
      },
      { status: 201 }
    );
  } catch (error) {
    log.error("Document upload/processing failed", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to upload and process document.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
