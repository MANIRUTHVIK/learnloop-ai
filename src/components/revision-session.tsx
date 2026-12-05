"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Layers, Loader2 } from "lucide-react";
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

  const current = queue[0];

  async function handleRate(rating: "again" | "hard" | "good" | "easy") {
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
  }

  if (!current) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 text-center">
          <CheckCircle2 className="mb-3 h-11 w-11 text-emerald-600" />
          <h2 className="text-lg font-semibold">All caught up!</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {reviewedCount > 0
              ? `You reviewed ${reviewedCount} flashcard${reviewedCount === 1 ? "" : "s"} in this session.`
              : "No flashcards are due for spaced-repetition review right now."}
          </p>
          <div className="mt-5 flex gap-3">
            <Link href="/flashcards">
              <Button variant="outline">
                <Layers className="h-4 w-4" />
                Browse All Flashcards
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

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{queue.length} cards remaining due</span>
        <span>Reviewed this session: {reviewedCount}</span>
      </div>

      <Card>
        <CardHeader>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="outline">{current.difficulty}</Badge>
            {current.topicName && (
              <Badge variant="secondary">{current.topicName}</Badge>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              Interval: {current.intervalDays}d · Reps: {current.repetitions}
            </span>
          </div>
          <CardTitle className="text-xl leading-relaxed">
            {current.question}
          </CardTitle>
          {current.sourceReference && (
            <CardDescription>{current.sourceReference}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {!revealed ? (
            <Button
              onClick={() => setRevealed(true)}
              className="w-full"
              size="lg"
            >
              <Eye className="h-4 w-4" />
              Reveal Answer
            </Button>
          ) : (
            <div className="space-y-5">
              <div className="rounded-lg border border-border bg-secondary/40 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Answer
                </p>
                <p className="text-base font-medium text-foreground">
                  {current.answer}
                </p>
                {current.explanation && (
                  <p className="mt-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                    {current.explanation}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-center text-xs font-medium text-muted-foreground">
                  How well did you recall this?
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Button
                    variant="destructive"
                    disabled={isSubmitting}
                    onClick={() => handleRate("again")}
                  >
                    Again
                  </Button>
                  <Button
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => handleRate("hard")}
                  >
                    Hard
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={isSubmitting}
                    onClick={() => handleRate("good")}
                  >
                    Good
                  </Button>
                  <Button
                    disabled={isSubmitting}
                    onClick={() => handleRate("easy")}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Easy"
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
