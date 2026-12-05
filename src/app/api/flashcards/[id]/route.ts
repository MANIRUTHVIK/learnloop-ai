import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { flashcards } from "@/db/schema";
import { getSession } from "@/lib/auth/session";

const updateFlashcardSchema = z.object({
  question: z.string().min(3).optional(),
  answer: z.string().min(1).optional(),
  explanation: z.string().nullable().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateFlashcardSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(flashcards)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(and(eq(flashcards.id, id), eq(flashcards.userId, session.userId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });
  }

  return NextResponse.json({ flashcard: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const deleted = await db
    .delete(flashcards)
    .where(and(eq(flashcards.id, id), eq(flashcards.userId, session.userId)))
    .returning({ id: flashcards.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, id: deleted[0].id });
}
