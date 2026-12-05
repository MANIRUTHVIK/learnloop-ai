import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { assessments, quizAttempts } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { createAIAssessment } from "@/lib/learning/assessments";
import { createRouteLogger } from "@/lib/logger";

const createAssessmentSchema = z.object({
  title: z.string().min(2, "Please enter an assessment title"),
  topicIds: z.array(z.string().uuid()).min(1, "Select at least one topic"),
  questionCount: z.number().int().min(3).max(25).default(10),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  durationMinutes: z.number().int().min(5).max(120).default(15),
  questionTypes: z
    .array(z.enum(["mcq", "true_false", "short_answer"]))
    .min(1, "Select at least one question type"),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      difficulty: assessments.difficulty,
      questionCount: assessments.questionCount,
      durationMinutes: assessments.durationMinutes,
      questionTypes: assessments.questionTypes,
      createdAt: assessments.createdAt,
      attemptCount: sql<number>`(select count(*)::int from ${quizAttempts} where ${quizAttempts.assessmentId} = ${assessments.id})`,
      bestScore: sql<number | null>`(select max(${quizAttempts.score}) from ${quizAttempts} where ${quizAttempts.assessmentId} = ${assessments.id} and ${quizAttempts.status} = 'completed')`,
    })
    .from(assessments)
    .where(eq(assessments.userId, session.userId))
    .orderBy(desc(assessments.createdAt));

  return NextResponse.json({ assessments: rows });
}

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/assessments");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid configuration" },
        { status: 400 }
      );
    }

    const result = await createAIAssessment({
      userId: session.userId,
      ...parsed.data,
    });

    log.info("Generated AI assessment", {
      assessmentId: result.assessment.id,
      questionCount: result.questionCount,
      provider: result.provider,
    });

    return NextResponse.json(
      {
        assessment: result.assessment,
        questionCount: result.questionCount,
        provider: result.provider,
      },
      { status: 201 }
    );
  } catch (error) {
    log.error("Assessment generation failed", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate assessment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
