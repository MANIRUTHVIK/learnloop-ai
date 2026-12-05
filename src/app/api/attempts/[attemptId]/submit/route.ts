import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { questions, quizAttempts, studentAnswers } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import {
  evaluateObjectiveAnswer,
  evaluateShortAnswer,
} from "@/lib/learning/grading";
import { createRouteLogger } from "@/lib/logger";

const submitAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      submittedAnswer: z.string(),
      timeSpentSeconds: z.number().int().min(0).optional(),
    })
  ),
  totalTimeSpentSeconds: z.number().int().min(0).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const log = createRouteLogger("POST /api/attempts/[attemptId]/submit");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { attemptId } = await context.params;
  const body = await request.json();
  const parsed = submitAttemptSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid submission" },
      { status: 400 }
    );
  }

  const db = getDb();

  const [attempt] = await db
    .select()
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.id, attemptId),
        eq(quizAttempts.userId, session.userId)
      )
    )
    .limit(1);

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  if (attempt.status === "completed") {
    return NextResponse.json({
      attemptId: attempt.id,
      score: attempt.score,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
    });
  }

  const assessmentQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.assessmentId, attempt.assessmentId))
    .orderBy(asc(questions.orderIndex));

  const answerMap = new Map(
    parsed.data.answers.map((a) => [a.questionId, a])
  );

  let totalScorePoints = 0;
  let correctCount = 0;
  const answerRows: Array<{
    attemptId: string;
    questionId: string;
    submittedAnswer: string;
    isCorrect: boolean;
    scoreAwarded: number;
    aiFeedback: string | null;
    timeSpentSeconds: number | null;
  }> = [];

  for (const q of assessmentQuestions) {
    const entry = answerMap.get(q.id);
    const submitted = entry?.submittedAnswer ?? "";
    const timeSpent = entry?.timeSpentSeconds ?? null;

    if (q.type === "mcq" || q.type === "true_false") {
      const isCorrect = evaluateObjectiveAnswer(submitted, q.correctAnswer);
      const scoreAwarded = isCorrect ? 1 : 0;
      if (isCorrect) correctCount++;
      totalScorePoints += scoreAwarded;

      answerRows.push({
        attemptId: attempt.id,
        questionId: q.id,
        submittedAnswer: submitted,
        isCorrect,
        scoreAwarded,
        aiFeedback: null,
        timeSpentSeconds: timeSpent,
      });
    } else {
      const graded = await evaluateShortAnswer({
        questionText: q.questionText,
        correctAnswer: q.correctAnswer,
        gradingCriteria: q.gradingCriteria,
        sourceReference: q.sourceReference,
        submittedAnswer: submitted,
      });
      if (graded.isCorrect) correctCount++;
      totalScorePoints += graded.scoreAwarded;

      answerRows.push({
        attemptId: attempt.id,
        questionId: q.id,
        submittedAnswer: submitted,
        isCorrect: graded.isCorrect,
        scoreAwarded: graded.scoreAwarded,
        aiFeedback: graded.feedback,
        timeSpentSeconds: timeSpent,
      });
    }
  }

  await db
    .delete(studentAnswers)
    .where(eq(studentAnswers.attemptId, attempt.id));

  if (answerRows.length > 0) {
    await db.insert(studentAnswers).values(answerRows);
  }

  const totalQuestions = assessmentQuestions.length || 1;
  const percentageScore = Math.round((totalScorePoints / totalQuestions) * 1000) / 10;

  await db
    .update(quizAttempts)
    .set({
      status: "completed",
      score: percentageScore,
      correctCount,
      completedAt: new Date(),
      timeSpentSeconds: parsed.data.totalTimeSpentSeconds ?? null,
    })
    .where(eq(quizAttempts.id, attempt.id));

  log.info("Graded and submitted quiz attempt", {
    attemptId: attempt.id,
    score: percentageScore,
    correctCount,
    totalQuestions,
  });

  return NextResponse.json({
    attemptId: attempt.id,
    score: percentageScore,
    correctCount,
    totalQuestions,
  });
}
