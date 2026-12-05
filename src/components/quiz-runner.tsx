"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Play,
  Loader2,
  AlertCircle,
  Send,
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
      setError("Network error while submitting. Your answers are still here—please retry.");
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
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="outline">{assessment.difficulty}</Badge>
              <Badge variant="secondary">
                {assessment.questionCount} questions
              </Badge>
              <Badge variant="secondary">
                {assessment.durationMinutes} minutes
              </Badge>
            </div>
            <CardTitle className="text-2xl">{assessment.title}</CardTitle>
            <CardDescription>
              Question types: {assessment.questionTypes.join(", ").toUpperCase()}.
              Objective questions are scored deterministically; short-answer
              questions are graded against stored criteria.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <div>{error}</div>
              </Alert>
            )}
            <div className="flex items-center gap-3">
              <Button onClick={startQuiz} disabled={isStarting}>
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
                <Button variant="outline">Back to Assessments</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {previousAttempts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Previous Attempts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {previousAttempts.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-medium">
                      Score: {att.score !== null ? `${Math.round(att.score)}%` : "—"}
                    </span>
                    <span className="ml-3 text-xs text-muted-foreground">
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-3 shadow-xs">
        <div>
          <h1 className="text-base font-semibold">{assessment.title}</h1>
          <p className="text-xs text-muted-foreground">
            Question {currentIndex + 1} of {questions.length} · {answeredCount}{" "}
            answered
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
              timeRemaining <= 60
                ? "border-destructive/40 bg-red-50 text-destructive"
                : "border-border bg-secondary text-foreground"
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatTimer(timeRemaining)}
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
                Submit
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

      <div className="flex flex-wrap gap-1.5">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = (answers[q.id] ?? "").trim().length > 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`h-8 w-8 cursor-pointer rounded-md border text-xs font-medium transition-colors ${
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground"
                  : isAnswered
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {currentQuestion && (
        <Card>
          <CardHeader>
            <div className="mb-2 flex items-center justify-between">
              <Badge variant="outline">
                {currentQuestion.type.replace("_", " ").toUpperCase()}
              </Badge>
              <Badge variant="secondary">{currentQuestion.difficulty}</Badge>
            </div>
            <CardTitle className="text-lg leading-relaxed">
              {currentIndex + 1}. {currentQuestion.questionText}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(currentQuestion.type === "mcq" ||
              currentQuestion.type === "true_false") &&
              currentQuestion.options && (
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt, i) => {
                    const selected = answers[currentQuestion.id] === opt;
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
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                          selected
                            ? "border-primary bg-accent font-medium text-accent-foreground"
                            : "border-border bg-card hover:bg-secondary/50"
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && (
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

            {currentQuestion.type === "short_answer" && (
              <textarea
                rows={4}
                placeholder="Type your answer here..."
                value={answers[currentQuestion.id] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-input bg-card p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            )}

            <div className="flex items-center justify-between pt-4">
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
