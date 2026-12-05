import { NextResponse } from "next/server";
import { and, asc, eq, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { flashcards, revisionSchedule, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { computeNextReview } from "@/lib/learning/spaced-repetition";
import { createRouteLogger } from "@/lib/logger";

const reviewSchema = z.object({
  scheduleId: z.string().uuid(),
  rating: z.enum(["again", "hard", "good", "easy"]),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const dueCards = await db
    .select({
      scheduleId: revisionSchedule.id,
      flashcardId: flashcards.id,
      question: flashcards.question,
      answer: flashcards.answer,
      explanation: flashcards.explanation,
      difficulty: flashcards.difficulty,
      sourceReference: flashcards.sourceReference,
      topicName: topics.name,
      intervalDays: revisionSchedule.intervalDays,
      easeFactor: revisionSchedule.easeFactor,
      repetitions: revisionSchedule.repetitions,
    })
    .from(revisionSchedule)
    .innerJoin(flashcards, eq(revisionSchedule.flashcardId, flashcards.id))
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .where(
      and(
        eq(revisionSchedule.userId, session.userId),
        lte(revisionSchedule.nextReviewAt, new Date())
      )
    )
    .orderBy(asc(revisionSchedule.nextReviewAt));

  return NextResponse.json({ dueCards });
}

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/revision");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload" }, { status: 400 });
  }

  const db = getDb();
  const [schedule] = await db
    .select()
    .from(revisionSchedule)
    .where(
      and(
        eq(revisionSchedule.id, parsed.data.scheduleId),
        eq(revisionSchedule.userId, session.userId)
      )
    )
    .limit(1);

  if (!schedule) {
    return NextResponse.json(
      { error: "Revision item not found" },
      { status: 404 }
    );
  }

  const next = computeNextReview({
    rating: parsed.data.rating,
    intervalDays: schedule.intervalDays,
    easeFactor: schedule.easeFactor,
    repetitions: schedule.repetitions,
  });

  const [updated] = await db
    .update(revisionSchedule)
    .set({
      intervalDays: next.intervalDays,
      easeFactor: next.easeFactor,
      repetitions: next.repetitions,
      nextReviewAt: next.nextReviewAt,
      lastReviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(revisionSchedule.id, schedule.id))
    .returning();

  log.info("Recorded spaced-repetition review", {
    scheduleId: schedule.id,
    rating: parsed.data.rating,
    nextIntervalDays: next.intervalDays,
  });

  return NextResponse.json({ schedule: updated });
}
