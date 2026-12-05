import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { documents, flashcards, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { generateFlashcardsFromDocument } from "@/lib/learning/flashcards";
import { createRouteLogger } from "@/lib/logger";

const generateRequestSchema = z.object({
  documentId: z.string().uuid(),
  topicId: z.string().uuid().optional(),
  count: z.number().int().min(1).max(20).default(8),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const documentId = searchParams.get("documentId");
  const topicId = searchParams.get("topicId");

  const conditions = [eq(flashcards.userId, session.userId)];
  if (documentId) conditions.push(eq(flashcards.documentId, documentId));
  if (topicId) conditions.push(eq(flashcards.topicId, topicId));

  const db = getDb();
  const rows = await db
    .select({
      id: flashcards.id,
      documentId: flashcards.documentId,
      topicId: flashcards.topicId,
      question: flashcards.question,
      answer: flashcards.answer,
      explanation: flashcards.explanation,
      difficulty: flashcards.difficulty,
      sourceReference: flashcards.sourceReference,
      createdAt: flashcards.createdAt,
      documentTitle: documents.title,
      topicName: topics.name,
    })
    .from(flashcards)
    .leftJoin(documents, eq(flashcards.documentId, documents.id))
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .where(and(...conditions))
    .orderBy(desc(flashcards.createdAt));

  return NextResponse.json({ flashcards: rows });
}

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/flashcards");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = generateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const result = await generateFlashcardsFromDocument({
      userId: session.userId,
      documentId: parsed.data.documentId,
      topicId: parsed.data.topicId,
      count: parsed.data.count,
      difficulty: parsed.data.difficulty,
    });

    log.info("Generated flashcards", {
      count: result.flashcards.length,
      provider: result.provider,
      documentId: parsed.data.documentId,
    });

    return NextResponse.json(
      {
        count: result.flashcards.length,
        provider: result.provider,
        flashcards: result.flashcards,
      },
      { status: 201 }
    );
  } catch (error) {
    log.error("Flashcard generation failed", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate flashcards.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
