"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
  Loader2,
  AlertCircle,
  Send,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

interface QuizQuestion {
  id: string;
  type: "mcq" | "true_false" | "short_answer";
  questionText: string;
  options: string[] | null;
  difficulty: "easy" | "medium" | "hard";
  orderIndex: number;
}

interface PreviousAttempt {
  id: string;
  score: number | null;
  correctCount: number | null;
  totalQuestions: number;
  completedAt: string | null;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QuizRunner({
  assessment,
  previousAttempts,
}: {
  assessment: {
    id: string;
    title: string;
    difficulty: string;
    questionCount: number;
    durationMinutes: number;
    questionTypes: string[];
  };
  previousAttempts: PreviousAttempt[];
}) {
  const router = useRouter();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeRemaining, setTimeRemaining] = useState(
    assessment.durationMinutes * 60
  );
  const [questionTimes, setQuestionTimes] = useState<Record<string, number>>(
    {}
  );

  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submittedRef = useRef(false);
  const totalElapsedRef = useRef(0);

  const handleSubmit = useCallback(async () => {
    if (!attemptId || submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        answers: questions.map((q) => ({
          questionId: q.id,
          submittedAnswer: answers[q.id] ?? "",
          timeSpentSeconds: questionTimes[q.id] ?? 0,
        })),
        totalTimeSpentSeconds: totalElapsedRef.current,
      };

      const res = await fetch(`/api/attempts/${attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        submittedRef.current = false;
        setError(data.error || "Failed to submit assessment.");
        setIsSubmitting(false);
        return;
      }

      router.push(`/attempts/${attemptId}`);
      router.refresh();
    } catch {
      submittedRef.current = false;
      setError(
        "Network error while submitting. Your answers are preserved—please retry."
      );
      setIsSubmitting(false);
    }
  }, [attemptId, answers, questionTimes, questions, router]);

  useEffect(() => {
    if (!attemptId || isSubmitting) return;

    const interval = setInterval(() => {
      totalElapsedRef.current += 1;

      const activeQuestion = questions[currentIndex];
      if (activeQuestion) {
        setQuestionTimes((prev) => ({
          ...prev,
          [activeQuestion.id]: (prev[activeQuestion.id] ?? 0) + 1,
        }));
      }

      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [attemptId, currentIndex, handleSubmit, isSubmitting, questions]);

  async function startQuiz() {
    setError(null);
    setIsStarting(true);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/attempts`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start assessment.");
        return;
      }
      setAttemptId(data.attemptId);
      setQuestions(data.questions);
      setTimeRemaining(assessment.durationMinutes * 60);
      totalElapsedRef.current = 0;
    } catch {
      setError("Network error while starting assessment.");
    } finally {
      setIsStarting(false);
    }
  }

  if (!attemptId) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{assessment.difficulty}</Badge>
              <Badge variant="secondary" className="tabular-nums">
                {assessment.questionCount} questions
              </Badge>
              <Badge variant="secondary" className="tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {assessment.durationMinutes} min
              </Badge>
            </div>
            <CardTitle className="font-heading text-3xl font-extrabold">
              {assessment.title}
            </CardTitle>
            <CardDescription className="reading-width text-base">
              Question types: {assessment.questionTypes.join(", ").toUpperCase()}.
              Stay focused—your score and explanations will be revealed after you
              submit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <div>{error}</div>
              </Alert>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={startQuiz} disabled={isStarting}>
                {isStarting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Assessment
                  </>
                )}
              </Button>
              <Link href="/assessments">
                <Button variant="outline" size="lg">
                  Back to Assessments
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {previousAttempts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Previous Attempts</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {previousAttempts.map((att) => (
                <div
                  key={att.id}
                  className="flex min-h-[52px] items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="text-sm">
                    <span className="font-bold text-foreground tabular-nums">
                      Score:{" "}
                      {att.score !== null ? `${Math.round(att.score)}%` : "—"}
                    </span>
                    <span className="ml-3 text-muted-foreground tabular-nums">
                      ({att.correctCount ?? 0}/{att.totalQuestions} correct)
                    </span>
                  </div>
                  <Link href={`/attempts/${att.id}`}>
                    <Button variant="outline" size="sm">
                      View Results
                    </Button>
                  </Link>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0
  ).length;
  const isLowTime = timeRemaining <= 60;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Quiet, Distraction-Free Quiz Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <div>
          <h1 className="font-heading text-lg font-extrabold text-foreground">
            {assessment.title}
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            Question {currentIndex + 1} of {questions.length} · {answeredCount}{" "}
            answered
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            aria-label="Time remaining"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-sm font-bold tabular-nums ${
              isLowTime
                ? "border-destructive/40 bg-destructive-bg text-destructive-soft-foreground"
                : "border-border bg-secondary text-foreground"
            }`}
          >
            {isLowTime ? (
              <AlertCircle className="h-4 w-4 text-destructive" />
            ) : (
              <Clock className="h-4 w-4 text-muted-foreground" />
            )}
            <span>{formatTimer(timeRemaining)}</span>
          </div>

          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Grading...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit Quiz
              </>
            )}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <div>{error}</div>
        </Alert>
      )}

      {/* Question Navigator */}
      <div className="flex flex-wrap gap-2">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = (answers[q.id] ?? "").trim().length > 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Question ${idx + 1}${isAnswered ? " (answered)" : ""}`}
              className={`h-11 min-w-[44px] cursor-pointer rounded-xl border px-2 text-sm font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground"
                  : isAnswered
                    ? "border-outline-strong bg-secondary text-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary/60"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {currentQuestion && (
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline">
                {currentQuestion.type.replace("_", " ").toUpperCase()}
              </Badge>
              <Badge variant="secondary">{currentQuestion.difficulty}</Badge>
            </div>
            <CardTitle className="reading-width text-xl leading-relaxed text-foreground">
              {currentIndex + 1}. {currentQuestion.questionText}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {(currentQuestion.type === "mcq" ||
              currentQuestion.type === "true_false") &&
              currentQuestion.options && (
                <div className="space-y-3">
                  {currentQuestion.options.map((opt, i) => {
                    const selected = answers[currentQuestion.id] === opt;
                    const letter = OPTION_LETTERS[i] ?? String(i + 1);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [currentQuestion.id]: opt,
                          }))
                        }
                        className={`flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          selected
                            ? "border-primary bg-accent font-bold text-foreground ring-1 ring-primary"
                            : "border-outline bg-card text-foreground hover:bg-secondary/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${
                              selected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-outline bg-secondary text-muted-foreground"
                            }`}
                          >
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {selected && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

            {currentQuestion.type === "short_answer" && (
              <textarea
                rows={5}
                placeholder="Write your answer clearly..."
                value={answers[currentQuestion.id] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-outline-strong bg-card p-4 text-base leading-relaxed text-foreground placeholder:text-subtle-text focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={currentIndex === questions.length - 1}
                onClick={() =>
                  setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
