import { z } from "zod";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  assessments,
  performanceAnalysis,
  questions,
  quizAttempts,
  studentAnswers,
  topics,
} from "@/db/schema";
import { generateStructuredWithFallback } from "@/lib/ai/router";

const diagnosisOutputSchema = z.object({
  overallSummary: z.string().min(10),
  evidenceBasedWeaknesses: z.array(
    z.object({
      concept: z.string().min(2),
      evidenceQuestionIds: z.array(z.string()),
      misconceptionExplanation: z.string().min(10),
      isEvidenceBacked: z.boolean(),
      suggestedRevision: z.string().min(5),
    })
  ),
  recommendedActions: z.array(z.string().min(5)).min(1),
});

export async function getOrCreateAttemptDiagnosis(params: {
  attemptId: string;
  userId: string;
}) {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(performanceAnalysis)
    .where(
      and(
        eq(performanceAnalysis.attemptId, params.attemptId),
        eq(performanceAnalysis.userId, params.userId)
      )
    )
    .limit(1);

  if (existing) {
    return { analysis: existing, cached: true };
  }

  const [attempt] = await db
    .select({
      id: quizAttempts.id,
      assessmentId: quizAttempts.assessmentId,
      score: quizAttempts.score,
      correctCount: quizAttempts.correctCount,
      totalQuestions: quizAttempts.totalQuestions,
      assessmentTitle: assessments.title,
    })
    .from(quizAttempts)
    .innerJoin(assessments, eq(quizAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(quizAttempts.id, params.attemptId),
        eq(quizAttempts.userId, params.userId)
      )
    )
    .limit(1);

  if (!attempt) {
    throw new Error("Attempt not found.");
  }

  const rows = await db
    .select({
      questionId: questions.id,
      orderIndex: questions.orderIndex,
      type: questions.type,
      questionText: questions.questionText,
      correctAnswer: questions.correctAnswer,
      difficulty: questions.difficulty,
      topicId: questions.topicId,
      topicName: topics.name,
      submittedAnswer: studentAnswers.submittedAnswer,
      isCorrect: studentAnswers.isCorrect,
      timeSpentSeconds: studentAnswers.timeSpentSeconds,
    })
    .from(questions)
    .leftJoin(topics, eq(questions.topicId, topics.id))
    .leftJoin(
      studentAnswers,
      and(
        eq(studentAnswers.questionId, questions.id),
        eq(studentAnswers.attemptId, attempt.id)
      )
    )
    .where(eq(questions.assessmentId, attempt.assessmentId))
    .orderBy(asc(questions.orderIndex));

  // Deterministic topic-wise breakdown
  const topicMap = new Map<
    string,
    { topicId: string; topicName: string; total: number; correct: number }
  >();

  for (const r of rows) {
    const tid = r.topicId || "general";
    const tname = r.topicName || "General";
    const entry = topicMap.get(tid) ?? {
      topicId: tid,
      topicName: tname,
      total: 0,
      correct: 0,
    };
    entry.total += 1;
    if (r.isCorrect) entry.correct += 1;
    topicMap.set(tid, entry);
  }

  const topicBreakdown = Array.from(topicMap.values()).map((t) => ({
    ...t,
    accuracy: Math.round((t.correct / (t.total || 1)) * 100),
  }));

  // Check previous completed attempts on the same assessment for repeated mistakes
  const prevAttempts = await db
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.assessmentId, attempt.assessmentId),
        eq(quizAttempts.userId, params.userId),
        eq(quizAttempts.status, "completed"),
        ne(quizAttempts.id, attempt.id)
      )
    )
    .orderBy(desc(quizAttempts.completedAt))
    .limit(3);

  const repeatedWrongQuestionIds = new Set<string>();
  if (prevAttempts.length > 0) {
    const prevWrong = await db
      .select({ questionId: studentAnswers.questionId })
      .from(studentAnswers)
      .where(
        and(
          eq(studentAnswers.attemptId, prevAttempts[0].id),
          eq(studentAnswers.isCorrect, false)
        )
      );
    for (const pw of prevWrong) {
      repeatedWrongQuestionIds.add(pw.questionId);
    }
  }

  const evidenceSummary = rows
    .map((r) => {
      const status = r.isCorrect ? "CORRECT" : "INCORRECT";
      const repeated =
        !r.isCorrect && repeatedWrongQuestionIds.has(r.questionId)
          ? " [REPEATED MISTAKE]"
          : "";
      return `Q${r.orderIndex + 1} (id=${r.questionId}, topic="${r.topicName || "General"}", diff=${r.difficulty}, time=${r.timeSpentSeconds ?? 0}s) [${status}${repeated}]
Question: ${r.questionText}
Submitted: ${r.submittedAnswer || "(blank)"}
Correct: ${r.correctAnswer}`;
    })
    .join("\n\n");

  const { data } = await generateStructuredWithFallback({
    schema: diagnosisOutputSchema,
    system: `You are an evidence-based learning diagnostician. Analyze the student's quiz attempt strictly using the submitted answers, topic accuracy, and time spent.
CRITICAL RULE: Distinguish evidence-based misconceptions from assumptions.
- Set "isEvidenceBacked": true ONLY when the student's actual submitted answer or repeated mistake demonstrates a specific conceptual error.
- If an answer was left blank or a low score lacks clear diagnostic evidence for why it was missed, set "isEvidenceBacked": false and explicitly note that it is an unanswered/insufficient-evidence gap rather than inventing a misconception.
- Always reference the exact question IDs in "evidenceQuestionIds".`,
    prompt: `Assessment: ${attempt.assessmentTitle}
Score: ${attempt.score ?? 0}% (${attempt.correctCount ?? 0}/${attempt.totalQuestions})

Topic Accuracy:
${topicBreakdown.map((t) => `- ${t.topicName}: ${t.accuracy}% (${t.correct}/${t.total})`).join("\n")}

Question-by-Question Evidence:
${evidenceSummary}`,
    temperature: 0.2,
  });

  const [created] = await db
    .insert(performanceAnalysis)
    .values({
      attemptId: attempt.id,
      userId: params.userId,
      overallSummary: data.overallSummary,
      topicBreakdown,
      evidenceBasedWeaknesses: data.evidenceBasedWeaknesses,
      recommendedActions: data.recommendedActions,
    })
    .returning();

  return { analysis: created, cached: false };
}
