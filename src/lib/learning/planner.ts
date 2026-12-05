import { randomUUID } from "crypto";
import { z } from "zod";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  documents,
  performanceAnalysis,
  quizAttempts,
  revisionSchedule,
  studyPlans,
  topics,
} from "@/db/schema";
import { generateStructuredWithFallback } from "@/lib/ai/router";

const studyPlanOutputSchema = z.object({
  title: z.string().min(3),
  items: z
    .array(
      z.object({
        topicName: z.string().min(2),
        activity: z.string().min(5),
        estimatedMinutes: z.number().int().min(5).max(180),
        priority: z.enum(["high", "medium", "low"]),
      })
    )
    .min(2),
});

export async function generatePersonalizedStudyPlan(params: {
  userId: string;
  title?: string;
  dailyMinutesAvailable: number;
  targetExamDate?: string | null;
}) {
  const db = getDb();

  const recentAnalyses = await db
    .select({
      overallSummary: performanceAnalysis.overallSummary,
      topicBreakdown: performanceAnalysis.topicBreakdown,
      evidenceBasedWeaknesses: performanceAnalysis.evidenceBasedWeaknesses,
    })
    .from(performanceAnalysis)
    .where(eq(performanceAnalysis.userId, params.userId))
    .orderBy(desc(performanceAnalysis.createdAt))
    .limit(3);

  const recentAttempts = await db
    .select({
      score: quizAttempts.score,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.userId, params.userId),
        eq(quizAttempts.status, "completed")
      )
    )
    .orderBy(desc(quizAttempts.completedAt))
    .limit(5);

  const [dueCardsAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(revisionSchedule)
    .where(
      and(
        eq(revisionSchedule.userId, params.userId),
        lte(revisionSchedule.nextReviewAt, new Date())
      )
    );

  const userTopics = await db
    .select({ name: topics.name })
    .from(topics)
    .innerJoin(documents, eq(topics.documentId, documents.id))
    .where(eq(documents.userId, params.userId))
    .limit(30);

  const dueFlashcards = dueCardsAgg?.count ?? 0;

  if (
    userTopics.length === 0 &&
    recentAnalyses.length === 0 &&
    dueFlashcards === 0
  ) {
    throw new Error(
      "Upload a document or complete a quiz first so we can personalize your study plan."
    );
  }

  const analysisContext =
    recentAnalyses.length > 0
      ? recentAnalyses
          .map(
            (a, idx) =>
              `Diagnosis ${idx + 1}: ${a.overallSummary}
Topics: ${a.topicBreakdown.map((t) => `${t.topicName} (${t.accuracy}%)`).join(", ")}
Weaknesses: ${a.evidenceBasedWeaknesses.map((w) => w.concept).join(", ")}`
          )
          .join("\n\n")
      : "No quiz diagnoses yet.";

  const { data } = await generateStructuredWithFallback({
    schema: studyPlanOutputSchema,
    system:
      "You are an adaptive personal study coach. Create a prioritized, realistic study plan tailored to the student's weak topics, pending flashcard revisions, daily available study time, and target exam date (if provided). Include concrete activities (revise notes, review flashcards, retake targeted quiz).",
    prompt: `Requested Plan Title: ${params.title || "Personalized Study Plan"}
Daily Available Study Time: ${params.dailyMinutesAvailable} minutes
Target Exam Date: ${params.targetExamDate || "Not specified"}
Pending Flashcards Due for Review: ${dueFlashcards}
Available Study Topics: ${userTopics.map((t) => t.name).join(", ") || "None"}
Recent Quiz Scores: ${recentAttempts.map((a) => `${Math.round(a.score ?? 0)}%`).join(", ") || "None"}

Recent Performance Diagnoses:
${analysisContext}

Generate 4 to 8 actionable study plan items.`,
    temperature: 0.3,
  });

  const planItems = data.items.map((item) => ({
    id: randomUUID(),
    topicName: item.topicName,
    activity: item.activity,
    estimatedMinutes: item.estimatedMinutes,
    priority: item.priority,
    completed: false,
  }));

  const [created] = await db
    .insert(studyPlans)
    .values({
      userId: params.userId,
      title: params.title?.trim() || data.title,
      dailyMinutesAvailable: params.dailyMinutesAvailable,
      targetExamDate: params.targetExamDate
        ? new Date(params.targetExamDate)
        : null,
      items: planItems,
    })
    .returning();

  return created;
}
