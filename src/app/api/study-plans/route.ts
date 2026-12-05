import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { studyPlans } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { generatePersonalizedStudyPlan } from "@/lib/learning/planner";
import { createRouteLogger } from "@/lib/logger";

const createPlanSchema = z.object({
  title: z.string().optional(),
  dailyMinutesAvailable: z.number().int().min(15).max(480).default(60),
  targetExamDate: z.string().nullable().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const plans = await db
    .select()
    .from(studyPlans)
    .where(eq(studyPlans.userId, session.userId))
    .orderBy(desc(studyPlans.createdAt));

  return NextResponse.json({ studyPlans: plans });
}

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/study-plans");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const plan = await generatePersonalizedStudyPlan({
      userId: session.userId,
      ...parsed.data,
    });

    log.info("Generated personalized study plan", {
      planId: plan.id,
      itemCount: plan.items.length,
    });

    return NextResponse.json({ studyPlan: plan }, { status: 201 });
  } catch (error) {
    log.error("Study plan generation failed", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate study plan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
