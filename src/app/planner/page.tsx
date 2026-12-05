import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { studyPlans } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  StudyPlannerManager,
  type StudyPlanRecord,
} from "@/components/study-planner-manager";

async function PlannerPageContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(studyPlans)
    .where(eq(studyPlans.userId, session.userId))
    .orderBy(desc(studyPlans.createdAt));

  const initialPlans: StudyPlanRecord[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    dailyMinutesAvailable: r.dailyMinutesAvailable,
    targetExamDate: r.targetExamDate ? r.targetExamDate.toISOString() : null,
    items: r.items,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Personalized Study Planner
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Prioritized revision activities based on your performance diagnosis
          and schedule.
        </p>
      </div>
      <StudyPlannerManager initialPlans={initialPlans} />
    </AppShell>
  );
}

export default function PlannerPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading study planner..." />}>
      <PlannerPageContent />
    </Suspense>
  );
}
