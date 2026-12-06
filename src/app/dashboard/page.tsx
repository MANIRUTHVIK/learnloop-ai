import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  MessageSquare,
  CalendarClock,
  ClipboardCheck,
  TrendingUp,
} from "lucide-react";
import { getDb } from "@/db";
import {
  assessments,
  documents,
  flashcards,
  quizAttempts,
  revisionSchedule,
  studyPlans,
} from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  ScoreProgressChart,
  type ScorePoint,
} from "@/components/dashboard-charts";
import { Button } from "@/components/ui/button";

async function DashboardContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const db = getDb();

  const [docCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(documents)
    .where(eq(documents.userId, session.userId));

  const [cardCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(flashcards)
    .where(eq(flashcards.userId, session.userId));

  const [dueCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(revisionSchedule)
    .where(
      and(
        eq(revisionSchedule.userId, session.userId),
        lte(revisionSchedule.nextReviewAt, new Date())
      )
    );

  const recentAttempts = await db
    .select({
      id: quizAttempts.id,
      score: quizAttempts.score,
      correctCount: quizAttempts.correctCount,
      totalQuestions: quizAttempts.totalQuestions,
      completedAt: quizAttempts.completedAt,
      assessmentTitle: assessments.title,
    })
    .from(quizAttempts)
    .innerJoin(assessments, eq(quizAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(quizAttempts.userId, session.userId),
        eq(quizAttempts.status, "completed")
      )
    )
    .orderBy(desc(quizAttempts.completedAt))
    .limit(8);

  const latestPlans = await db
    .select()
    .from(studyPlans)
    .where(eq(studyPlans.userId, session.userId))
    .orderBy(desc(studyPlans.createdAt))
    .limit(1);

  const avgScore =
    recentAttempts.length > 0
      ? Math.round(
          recentAttempts.reduce((acc, a) => acc + (a.score ?? 0), 0) /
            recentAttempts.length
        )
      : null;

  const latestPlan = latestPlans[0];
  const nextPlanItem = latestPlan?.items.find((i) => !i.completed) ?? null;
  const planCompleted = latestPlan
    ? latestPlan.items.filter((i) => i.completed).length
    : 0;
  const planTotal = latestPlan ? latestPlan.items.length : 0;

  const totalDocs = docCount?.count ?? 0;
  const totalCards = cardCount?.count ?? 0;
  const dueNumber = dueCount?.count ?? 0;

  const chartData: ScorePoint[] = [...recentAttempts]
    .reverse()
    .map((a, idx) => ({
      label: `Attempt ${idx + 1}`,
      score: Math.round(a.score ?? 0),
      title: a.assessmentTitle,
    }));

  // Determine the single clearest "What to study next" action
  let nextAction = {
    eyebrow: "What to study next",
    title: "Upload your first study notes",
    description:
      "Add a PDF, DOCX, PPTX, or Markdown file to extract topics and generate practice material.",
    href: "/documents",
    cta: "Upload notes",
  };

  if (nextPlanItem) {
    nextAction = {
      eyebrow: "What to study next",
      title: `${nextPlanItem.topicName}: ${nextPlanItem.activity}`,
      description: `From "${latestPlan.title}" · Estimated ${nextPlanItem.estimatedMinutes} min (${planCompleted} of ${planTotal} tasks completed).`,
      href: "/planner",
      cta: "Continue study plan",
    };
  } else if (dueNumber > 0) {
    nextAction = {
      eyebrow: "What to study next",
      title: `Review ${dueNumber} due flashcard${dueNumber === 1 ? "" : "s"}`,
      description:
        "Short active-recall sessions keep key definitions fresh before your next quiz.",
      href: "/revision",
      cta: "Start revision",
    };
  } else if (totalDocs > 0) {
    nextAction = {
      eyebrow: "What to study next",
      title: "Test yourself on your study materials",
      description:
        "Take a short quiz to check your understanding and uncover any weak concepts.",
      href: "/assessments",
      cta: "Take a quiz",
    };
  }

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="space-y-8">
        {/* Greeting */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Welcome back, {session.name}
            </h1>
            <p className="mt-1 text-base text-muted-foreground">
              Pick up where you left off or check your recent mastery.
            </p>
          </div>

          {avgScore !== null && (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-success-border bg-success-soft px-3.5 py-1.5 text-sm font-bold text-success-text-soft tabular-nums">
              <TrendingUp className="h-4 w-4" />
              <span>Average mastery: {avgScore}%</span>
            </div>
          )}
        </section>

        {/* 1. Lead with "What to study next" (Single Primary CTA on view) */}
        <section
          aria-label="Recommended next step"
          className="rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="reading-width space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-foreground">
                <CalendarClock className="h-3.5 w-3.5" />
                {nextAction.eyebrow}
              </span>
              <h2 className="font-heading text-2xl font-extrabold text-foreground">
                {nextAction.title}
              </h2>
              <p className="text-base text-muted-foreground">
                {nextAction.description}
              </p>
            </div>

            <Link href={nextAction.href} className="shrink-0">
              <Button size="lg" className="w-full sm:w-auto">
                <span>{nextAction.cta}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>

        {/* 2. Due Revisions & Quick Study Stats */}
        <section
          aria-label="Due revisions and study totals"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <Link
            href="/revision"
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Due Revisions
              </p>
              <p className="font-heading text-3xl font-extrabold tabular-nums text-foreground">
                {dueNumber}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  dueNumber > 0
                    ? "bg-warning-soft text-warning-text-soft"
                    : "bg-success-soft text-success-text-soft"
                }`}
              >
                {dueNumber > 0 ? (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    Ready to review
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All caught up
                  </>
                )}
              </span>
            </div>
            <Layers className="h-6 w-6 text-primary" />
          </Link>

          <Link
            href="/documents"
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Study Documents
              </p>
              <p className="font-heading text-3xl font-extrabold tabular-nums text-foreground">
                {totalDocs}
              </p>
              <p className="text-xs font-semibold text-muted-foreground">
                {totalCards} flashcards created
              </p>
            </div>
            <FileText className="h-6 w-6 text-primary" />
          </Link>

          <Link
            href="/assessments"
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Completed Quizzes
              </p>
              <p className="font-heading text-3xl font-extrabold tabular-nums text-foreground">
                {recentAttempts.length}
              </p>
              <p className="text-xs font-semibold text-muted-foreground">
                {avgScore !== null ? `${avgScore}% average` : "No scores yet"}
              </p>
            </div>
            <ClipboardCheck className="h-6 w-6 text-success" />
          </Link>
        </section>

        {/* 3. Mastery Progression & Recent Attempts */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-7">
            <div className="mb-4">
              <h2 className="font-heading text-lg font-extrabold text-foreground">
                Mastery Progression
              </h2>
              <p className="text-sm text-muted-foreground">
                Scores across your completed quiz attempts
              </p>
            </div>
            <ScoreProgressChart data={chartData} />
          </div>

          <div className="flex flex-col rounded-2xl border border-border bg-card p-6 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-lg font-extrabold text-foreground">
                Recent Quiz Attempts
              </h2>
              <Link
                href="/assessments"
                className="text-sm font-bold text-primary hover:underline"
              >
                View all
              </Link>
            </div>

            {recentAttempts.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-8 text-center">
                <p className="text-sm font-bold text-foreground">
                  No quiz attempts yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Start an assessment to see your results and diagnosis here.
                </p>
              </div>
            ) : (
              <div className="flex-1 divide-y divide-border">
                {recentAttempts.slice(0, 4).map((att) => {
                  const pct = Math.round(att.score ?? 0);
                  const isStrong = pct >= 80;
                  return (
                    <Link
                      key={att.id}
                      href={`/attempts/${att.id}`}
                      className="-mx-2 flex min-h-[52px] items-center justify-between gap-4 rounded-xl px-2 py-3 transition-colors hover:bg-secondary/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {att.assessmentTitle}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {att.correctCount ?? 0} of {att.totalQuestions} correct
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums ${
                          isStrong
                            ? "border-success-border bg-success-soft text-success-text-soft"
                            : "border-warning-border bg-warning-soft text-warning-text-soft"
                        }`}
                      >
                        {isStrong ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {pct}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Compact Workspace Shortcuts (avoids repetitive identical cards) */}
        <section className="rounded-2xl border border-border bg-secondary/50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="h-5 w-5 text-primary" />
              <p className="text-sm font-bold text-foreground">
                Have a question about your uploaded notes?
              </p>
            </div>
            <Link
              href="/tutor"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              <span>Open AI Tutor</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoader />}>
      <DashboardContent />
    </Suspense>
  );
}
