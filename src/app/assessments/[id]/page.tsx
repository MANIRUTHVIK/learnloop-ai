import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assessments, quizAttempts } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { QuizRunner } from "@/components/quiz-runner";

async function AssessmentTakeContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const db = getDb();

  const [assessment] = await db
    .select()
    .from(assessments)
    .where(and(eq(assessments.id, id), eq(assessments.userId, session.userId)))
    .limit(1);

  if (!assessment) {
    notFound();
  }

  const completedAttempts = await db
    .select({
      id: quizAttempts.id,
      score: quizAttempts.score,
      correctCount: quizAttempts.correctCount,
      totalQuestions: quizAttempts.totalQuestions,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.assessmentId, assessment.id),
        eq(quizAttempts.userId, session.userId),
        eq(quizAttempts.status, "completed")
      )
    )
    .orderBy(desc(quizAttempts.completedAt));

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <QuizRunner
        assessment={{
          id: assessment.id,
          title: assessment.title,
          difficulty: assessment.difficulty,
          questionCount: assessment.questionCount,
          durationMinutes: assessment.durationMinutes,
          questionTypes: assessment.questionTypes,
        }}
        previousAttempts={completedAttempts.map((a) => ({
          ...a,
          completedAt: a.completedAt ? a.completedAt.toISOString() : null,
        }))}
      />
    </AppShell>
  );
}

export default function AssessmentTakePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading assessment...
        </div>
      }
    >
      <AssessmentTakeContent params={params} />
    </Suspense>
  );
}
