import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, eq, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { flashcards, revisionSchedule, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  RevisionSession,
  type DueRevisionCard,
} from "@/components/revision-session";

async function RevisionPageContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const db = getDb();
  const dueCards: DueRevisionCard[] = await db
    .select({
      scheduleId: revisionSchedule.id,
      flashcardId: flashcards.id,
      question: flashcards.question,
      answer: flashcards.answer,
      explanation: flashcards.explanation,
      difficulty: flashcards.difficulty,
      sourceReference: flashcards.sourceReference,
      topicName: topics.name,
      intervalDays: revisionSchedule.intervalDays,
      repetitions: revisionSchedule.repetitions,
    })
    .from(revisionSchedule)
    .innerJoin(flashcards, eq(revisionSchedule.flashcardId, flashcards.id))
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .where(
      and(
        eq(revisionSchedule.userId, session.userId),
        lte(revisionSchedule.nextReviewAt, new Date())
      )
    )
    .orderBy(asc(revisionSchedule.nextReviewAt));

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Spaced-Repetition Revision
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review due flashcards and rate your recall to schedule optimal
          follow-up intervals.
        </p>
      </div>
      <RevisionSession initialDueCards={dueCards} />
    </AppShell>
  );
}

export default function RevisionPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading revision queue..." />}>
      <RevisionPageContent />
    </Suspense>
  );
}
