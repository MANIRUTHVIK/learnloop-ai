import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import {
  FileText,
  Layers,
  Repeat,
  ClipboardCheck,
  MessageSquare,
  CalendarClock,
  ArrowRight,
  CheckCircle2,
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

const LOOP_STEPS = [
  "Upload",
  "Understand",
  "Learn",
  "Assess",
  "Diagnose",
  "Improve",
];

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
  const planCompleted = latestPlan
    ? latestPlan.items.filter((i) => i.completed).length
    : 0;
  const planTotal = latestPlan ? latestPlan.items.length : 0;

  const chartData: ScorePoint[] = [...recentAttempts]
    .reverse()
    .map((a, idx) => ({
      label: `#${idx + 1}`,
      score: Math.round(a.score ?? 0),
      title: a.assessmentTitle,
    }));

  const dueNumber = dueCount?.count ?? 0;

  const LEARNING_MODULES = [
    {
      title: "Study Documents",
      description:
        "Upload & organize PDFs, lecture slides, and study notes.",
      actionText: "Manage documents",
      icon: FileText,
      href: "/documents",
      iconClass: "bg-[#e2dfff]/60 text-[#3525cd]",
      badge: null as string | null,
    },
    {
      title: "Smart Flashcards",
      description:
        "AI-generated active recall decks tailored to your notes.",
      actionText: "Review flashcards",
      icon: Layers,
      href: "/flashcards",
      iconClass: "bg-[#e2dfff]/60 text-[#3525cd]",
      badge: dueNumber > 0 ? `${dueNumber} due` : null,
    },
    {
      title: "Spaced Revision",
      description:
        "Adaptive review schedule optimized for long-term retention.",
      actionText: "Open schedule",
      icon: Repeat,
      href: "/revision",
      iconClass: "bg-[#e2dfff]/60 text-[#3525cd]",
      badge: null,
    },
    {
      title: "Assessments",
      description:
        "Practice quizzes & diagnostic tests to pinpoint knowledge gaps.",
      actionText: "Start assessment",
      icon: ClipboardCheck,
      href: "/assessments",
      iconClass: "bg-[#6cf8bb]/50 text-[#006c49]",
      badge: null,
    },
    {
      title: "Study Planner",
      description:
        "Personalized daily & weekly goals to keep your momentum steady.",
      actionText: latestPlan
        ? `View study plan (${planCompleted}/${planTotal})`
        : "View study plan",
      icon: CalendarClock,
      href: "/planner",
      iconClass: "bg-[#6cf8bb]/50 text-[#006c49]",
      badge: null,
    },
    {
      title: "AI Tutor",
      description:
        "Ask questions grounded directly in your uploaded study materials.",
      actionText: "Ask AI Tutor",
      icon: MessageSquare,
      href: "/tutor",
      iconClass: "bg-[#4f46e5] text-white",
      badge: null,
    },
  ];

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="space-y-8">
        {/* Stitch Header Row */}
        <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight text-[#131b2e] md:text-4xl">
              Welcome back, {session.name}
            </h1>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-[#464555]">
              {LOOP_STEPS.map((step) => (
                <span key={step} className="inline-flex items-center gap-1.5">
                  <span>{step}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#777587]" />
                </span>
              ))}
              <span className="font-semibold text-[#3525cd]">Retest</span>
            </p>
          </div>

          {avgScore !== null && (
            <div className="inline-flex w-fit items-center gap-2.5 rounded-full border border-[#006c49]/20 bg-[#6cf8bb]/40 px-4 py-2 text-[#005236] shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#006c49]" />
              <span className="text-sm font-semibold tabular-nums">
                Avg Assessment Score: {avgScore}%
              </span>
            </div>
          )}
        </section>

        {/* Stitch 4 KPI Stat Cards */}
        <section
          aria-label="Key Performance Indicators"
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="flex items-start justify-between rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs transition-all hover:shadow-md">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
                Study Documents
              </p>
              <p className="text-3xl font-bold text-[#131b2e] tabular-nums">
                {docCount?.count ?? 0}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#e2dfff]/60 text-[#3525cd]">
              <FileText className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-start justify-between rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs transition-all hover:shadow-md">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
                Flashcards
              </p>
              <div className="flex items-baseline gap-2.5">
                <p className="text-3xl font-bold text-[#131b2e] tabular-nums">
                  {cardCount?.count ?? 0}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ffddb8]/70 px-2.5 py-0.5 text-xs font-semibold text-[#653e00]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#684000]" />
                  {dueNumber} due
                </span>
              </div>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#e2dfff]/60 text-[#3525cd]">
              <Layers className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-start justify-between rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs transition-all hover:shadow-md">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
                Completed Quizzes
              </p>
              <p className="text-3xl font-bold text-[#131b2e] tabular-nums">
                {recentAttempts.length}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#6cf8bb]/50 text-[#006c49]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-start justify-between rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs transition-all hover:shadow-md">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
                Average Score
              </p>
              <p className="text-3xl font-bold text-[#131b2e] tabular-nums">
                {avgScore !== null ? `${avgScore}%` : "—"}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#6cf8bb]/50 text-[#006c49]">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </section>

        {/* Stitch 2-Column Analytics Row (7 / 5 split) */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#131b2e]">
                  Assessment Score Progression
                </h2>
                <p className="mt-0.5 text-xs text-[#464555]">
                  Quiz performance across your recent attempts
                </p>
              </div>
            </div>
            <ScoreProgressChart data={chartData} />
          </div>

          <div className="flex flex-col rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#131b2e]">
                Recent Quiz Attempts
              </h2>
              <Link
                href="/assessments"
                className="text-sm font-semibold text-[#3525cd] hover:underline"
              >
                View all
              </Link>
            </div>

            {recentAttempts.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-10 text-xs text-[#464555]">
                No completed attempts yet.
              </div>
            ) : (
              <div className="flex-1 divide-y divide-[#e2e8f0]">
                {recentAttempts.slice(0, 4).map((att) => {
                  const pct = Math.round(att.score ?? 0);
                  const isGood = pct >= 80;
                  return (
                    <Link
                      key={att.id}
                      href={`/attempts/${att.id}`}
                      className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3.5 transition-colors hover:bg-[#f2f3ff]/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#131b2e]">
                          {att.assessmentTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-[#464555]">
                          {att.correctCount ?? 0}/{att.totalQuestions} correct
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                          isGood
                            ? "bg-[#6cf8bb]/40 text-[#005236]"
                            : "bg-[#ffddb8]/70 text-[#653e00]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isGood ? "bg-[#006c49]" : "bg-[#684000]"
                          }`}
                        />
                        {pct}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Stitch Quick-Action Learning Modules Grid (3x2) */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#131b2e]">
            Learning Modules
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {LEARNING_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.title}
                  href={mod.href}
                  className="group flex flex-col justify-between gap-4 rounded-xl border border-[#c7c4d8]/70 bg-white p-6 shadow-xs transition-all duration-150 hover:border-[#777587] hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${mod.iconClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    {mod.badge ? (
                      <span className="inline-flex items-center rounded-full bg-[#ffddb8]/70 px-2.5 py-0.5 text-xs font-semibold text-[#653e00]">
                        {mod.badge}
                      </span>
                    ) : (
                      <ArrowRight className="h-5 w-5 text-[#464555] transition-all group-hover:translate-x-0.5 group-hover:text-[#3525cd]" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#131b2e]">
                      {mod.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#464555]">
                      {mod.description}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#3525cd]">
                    {mod.actionText}
                  </span>
                </Link>
              );
            })}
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
