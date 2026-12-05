import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { processDocumentIntelligence } from "@/lib/documents/ingest";
import { createRouteLogger } from "@/lib/logger";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const log = createRouteLogger("POST /api/documents/[id]/reprocess");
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
      extractedText: documents.extractedText,
    })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, session.userId)))
    .limit(1);

  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (!doc.extractedText) {
    return NextResponse.json(
      { error: "No extracted text available to reprocess." },
      { status: 400 }
    );
  }

  try {
    const stats = await processDocumentIntelligence({
      documentId: doc.id,
      title: doc.title,
      fullText: doc.extractedText,
      sections: [
        { pageNumber: null, sectionTitle: null, text: doc.extractedText },
      ],
    });
    log.info("Document reprocessed", { documentId: doc.id, ...stats });
    return NextResponse.json({ success: true, ...stats });
  } catch (error) {
    log.error("Document reprocessing failed", error, { documentId: doc.id });
    const message =
      error instanceof Error ? error.message : "Reprocessing failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
