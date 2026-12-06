import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
} from "lucide-react";
import { getDb } from "@/db";
import {
  assessments,
  performanceAnalysis,
  questions,
  quizAttempts,
  studentAnswers,
  topics,
} from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { AttemptDiagnosisPanel } from "@/components/attempt-diagnosis-panel";
import { WorkspaceLoader } from "@/components/workspace-loader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

async function AttemptResultContent({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { attemptId } = await params;
  const db = getDb();

  const [attempt] = await db
    .select({
      id: quizAttempts.id,
      assessmentId: quizAttempts.assessmentId,
      status: quizAttempts.status,
      score: quizAttempts.score,
      correctCount: quizAttempts.correctCount,
      totalQuestions: quizAttempts.totalQuestions,
      timeSpentSeconds: quizAttempts.timeSpentSeconds,
      completedAt: quizAttempts.completedAt,
      assessmentTitle: assessments.title,
    })
    .from(quizAttempts)
    .innerJoin(assessments, eq(quizAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(quizAttempts.id, attemptId),
        eq(quizAttempts.userId, session.userId)
      )
    )
    .limit(1);

  if (!attempt) {
    notFound();
  }

  const rows = await db
    .select({
      questionId: questions.id,
      type: questions.type,
      questionText: questions.questionText,
      correctAnswer: questions.correctAnswer,
      explanation: questions.explanation,
      difficulty: questions.difficulty,
      sourceReference: questions.sourceReference,
      topicName: topics.name,
      submittedAnswer: studentAnswers.submittedAnswer,
      isCorrect: studentAnswers.isCorrect,
      scoreAwarded: studentAnswers.scoreAwarded,
      aiFeedback: studentAnswers.aiFeedback,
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

  const [existingAnalysis] = await db
    .select()
    .from(performanceAnalysis)
    .where(
      and(
        eq(performanceAnalysis.attemptId, attempt.id),
        eq(performanceAnalysis.userId, session.userId)
      )
    )
    .limit(1);

  const scorePct = attempt.score !== null ? Math.round(attempt.score) : 0;

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <Link
          href="/assessments"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessments
        </Link>

        <Card>
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Badge
                variant={
                  scorePct >= 75
                    ? "success"
                    : scorePct >= 50
                      ? "warning"
                      : "destructive"
                }
                className="mb-2"
              >
                {attempt.status === "completed" ? "Completed" : "In Progress"}
              </Badge>
              <CardTitle className="text-2xl">
                {attempt.assessmentTitle} — Results
              </CardTitle>
              <CardDescription className="mt-1 flex flex-wrap items-center gap-3">
                <span>
                  Score: <strong>{scorePct}%</strong> ({attempt.correctCount ?? 0}
                  /{attempt.totalQuestions} correct)
                </span>
                {attempt.timeSpentSeconds !== null && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {Math.floor(attempt.timeSpentSeconds / 60)}m{" "}
                    {attempt.timeSpentSeconds % 60}s
                  </span>
                )}
              </CardDescription>
            </div>

            <Link href={`/assessments/${attempt.assessmentId}`}>
              <Button variant="outline">
                <RotateCcw className="h-4 w-4" />
                Retake Quiz
              </Button>
            </Link>
          </CardHeader>
        </Card>
      </div>

      <AttemptDiagnosisPanel
        attemptId={attempt.id}
        initialAnalysis={existingAnalysis ?? null}
      />

      <div className="space-y-4">
        <h2 className="font-heading text-xl font-extrabold text-foreground">
          Question Breakdown
        </h2>

        {rows.map((row, idx) => {
          const isCorrect = Boolean(row.isCorrect);
          return (
            <Card key={row.questionId}>
              <CardContent className="space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground tabular-nums">
                      Q{idx + 1}
                    </span>
                    {isCorrect ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Correct
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <XCircle className="h-3.5 w-3.5" />
                        Incorrect
                      </Badge>
                    )}
                    <Badge variant="outline">{row.difficulty}</Badge>
                    {row.topicName && (
                      <Badge variant="secondary">{row.topicName}</Badge>
                    )}
                  </div>
                  {row.timeSpentSeconds !== null && (
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                      {row.timeSpentSeconds}s spent
                    </span>
                  )}
                </div>

                <p className="reading-width text-base font-bold leading-relaxed text-foreground">
                  {row.questionText}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div
                    className={`rounded-xl border p-3.5 text-sm ${
                      isCorrect
                        ? "border-border bg-secondary/50"
                        : "border-destructive/25 bg-destructive-bg text-destructive-soft-foreground"
                    }`}
                  >
                    <span className="font-bold">Your Answer: </span>
                    <span>{row.submittedAnswer || "(Unanswered)"}</span>
                  </div>
                  <div className="rounded-xl border border-success-border bg-success-bg p-3.5 text-sm text-success-text-soft">
                    <span className="font-bold">Correct Idea: </span>
                    <span>{row.correctAnswer}</span>
                  </div>
                </div>

                {row.aiFeedback && (
                  <p className="reading-width rounded-xl border border-border bg-accent/50 p-3.5 text-sm text-foreground">
                    <strong>Grading Feedback:</strong> {row.aiFeedback}
                  </p>
                )}

                <div className="reading-width space-y-1 text-sm text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Explanation: </strong>
                    {row.explanation}
                  </p>
                  {row.sourceReference && (
                    <p className="text-xs font-semibold text-primary">
                      Source: {row.sourceReference}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}

export default function AttemptResultPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading results..." />}>
      <AttemptResultContent params={params} />
    </Suspense>
  );
}
