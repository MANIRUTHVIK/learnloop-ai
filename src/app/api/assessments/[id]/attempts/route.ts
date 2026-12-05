import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assessments, questions, quizAttempts } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { createRouteLogger } from "@/lib/logger";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const log = createRouteLogger("POST /api/assessments/[id]/attempts");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const [assessment] = await db
    .select()
    .from(assessments)
    .where(and(eq(assessments.id, id), eq(assessments.userId, session.userId)))
    .limit(1);

  if (!assessment) {
    log.warn("Assessment not found", { assessmentId: id });
    return NextResponse.json(
      { error: "Assessment not found" },
      { status: 404 }
    );
  }

  const assessmentQuestions = await db
    .select({
      id: questions.id,
      type: questions.type,
      questionText: questions.questionText,
      options: questions.options,
      difficulty: questions.difficulty,
      orderIndex: questions.orderIndex,
    })
    .from(questions)
    .where(eq(questions.assessmentId, assessment.id))
    .orderBy(asc(questions.orderIndex));

  if (assessmentQuestions.length === 0) {
    log.warn("Assessment has no questions", { assessmentId: assessment.id });
    return NextResponse.json(
      { error: "This assessment has no questions." },
      { status: 400 }
    );
  }

  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      assessmentId: assessment.id,
      userId: session.userId,
      status: "in_progress",
      totalQuestions: assessmentQuestions.length,
    })
    .returning();

  log.info("Started quiz attempt", {
    attemptId: attempt.id,
    assessmentId: assessment.id,
    totalQuestions: assessmentQuestions.length,
  });

  return NextResponse.json(
    {
      attemptId: attempt.id,
      assessment: {
        id: assessment.id,
        title: assessment.title,
        durationMinutes: assessment.durationMinutes,
        totalQuestions: assessmentQuestions.length,
      },
      questions: assessmentQuestions,
    },
    { status: 201 }
  );
}
