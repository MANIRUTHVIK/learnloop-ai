"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Layers,
  Loader2,
  BookOpen,
  RotateCcw,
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

export interface DueRevisionCard {
  scheduleId: string;
  flashcardId: string;
  question: string;
  answer: string;
  explanation: string | null;
  difficulty: "easy" | "medium" | "hard";
  sourceReference: string | null;
  topicName: string | null;
  intervalDays: number;
  repetitions: number;
}

export function RevisionSession({
  initialDueCards,
}: {
  initialDueCards: DueRevisionCard[];
}) {
  const [queue, setQueue] = useState<DueRevisionCard[]>(initialDueCards);
  const [revealed, setRevealed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const totalInitial = initialDueCards.length;
  const current = queue[0];

  const handleRate = useCallback(
    async (rating: "again" | "hard" | "good" | "easy") => {
      if (!current || isSubmitting) return;
      setIsSubmitting(true);
      try {
        const res = await fetch("/api/revision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scheduleId: current.scheduleId,
            rating,
          }),
        });
        if (res.ok) {
          setQueue((prev) => prev.slice(1));
          setRevealed(false);
          setReviewedCount((c) => c + 1);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [current, isSubmitting]
  );

  // Keyboard shortcuts: Space/Enter to reveal, 1-4 to rate
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!current || isSubmitting) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (!revealed && (e.code === "Space" || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
        return;
      }

      if (revealed) {
        if (e.key === "1") void handleRate("again");
        else if (e.key === "2") void handleRate("hard");
        else if (e.key === "3") void handleRate("good");
        else if (e.key === "4") void handleRate("easy");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, handleRate, isSubmitting, revealed]);

  if (!current) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-text-soft">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="font-heading text-2xl font-extrabold text-foreground">
            All caught up
          </h2>
          <p className="mt-2 max-w-md text-base text-muted-foreground">
            {reviewedCount > 0
              ? `You reviewed ${reviewedCount} flashcard${reviewedCount === 1 ? "" : "s"} in this session.`
              : "No flashcards are due for review right now."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/flashcards">
              <Button variant="outline">
                <Layers className="h-4 w-4" />
                Browse Flashcards
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button>Back to Dashboard</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const progressPct =
    totalInitial > 0 ? Math.round((reviewedCount / totalInitial) * 100) : 0;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold text-muted-foreground tabular-nums">
          <span>{queue.length} remaining due</span>
          <span>
            {reviewedCount} of {totalInitial} reviewed
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Large Readable Flashcard */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{current.difficulty}</Badge>
            {current.topicName && (
              <Badge variant="secondary">{current.topicName}</Badge>
            )}
            <span className="ml-auto text-xs font-semibold text-muted-foreground tabular-nums">
              Interval: {current.intervalDays}d · Reps: {current.repetitions}
            </span>
          </div>

          <CardTitle className="reading-width text-2xl leading-snug text-foreground">
            {current.question}
          </CardTitle>

          {current.sourceReference && (
            <CardDescription className="flex items-center gap-1.5 text-sm">
              <BookOpen className="h-4 w-4 text-primary" />
              <span>{current.sourceReference}</span>
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {!revealed ? (
            <div className="space-y-2">
              <Button
                onClick={() => setRevealed(true)}
                className="w-full"
                size="lg"
              >
                <Eye className="h-4 w-4" />
                Reveal Answer
              </Button>
              <p className="hidden text-center text-xs text-subtle-text sm:block">
                Tip: Press <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px]">Space</kbd> to reveal
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-2xl border border-primary/25 bg-accent/50 p-5">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-accent-foreground">
                  Answer
                </p>
                <p className="reading-width text-lg font-bold leading-relaxed text-foreground">
                  {current.answer}
                </p>
                {current.explanation && (
                  <p className="reading-width mt-3 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
                    {current.explanation}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-center text-sm font-bold text-foreground">
                  How well did you recall this?
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <Button
                    variant="destructive"
                    disabled={isSubmitting}
                    onClick={() => void handleRate("again")}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Again
                    <span className="hidden font-mono text-[11px] opacity-80 sm:inline">
                      [1]
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => void handleRate("hard")}
                  >
                    Hard
                    <span className="hidden font-mono text-[11px] opacity-70 sm:inline">
                      [2]
                    </span>
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={isSubmitting}
                    onClick={() => void handleRate("good")}
                  >
                    Good
                    <span className="hidden font-mono text-[11px] opacity-70 sm:inline">
                      [3]
                    </span>
                  </Button>
                  <Button
                    disabled={isSubmitting}
                    onClick={() => void handleRate("easy")}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        Easy
                        <span className="hidden font-mono text-[11px] opacity-85 sm:inline">
                          [4]
                        </span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
