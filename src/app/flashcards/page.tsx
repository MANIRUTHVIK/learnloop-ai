import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, flashcards, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  FlashcardsManager,
  type DocOption,
  type FlashcardItem,
} from "@/components/flashcards-manager";

async function FlashcardsPageContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const db = getDb();

  const processedDocs = await db
    .select({ id: documents.id, title: documents.title })
    .from(documents)
    .where(
      and(
        eq(documents.userId, session.userId),
        eq(documents.processingStatus, "completed")
      )
    )
    .orderBy(desc(documents.createdAt));

  const allTopics = await db
    .select({
      id: topics.id,
      documentId: topics.documentId,
      name: topics.name,
    })
    .from(topics)
    .orderBy(asc(topics.createdAt));

  const docOptions: DocOption[] = processedDocs.map((d) => ({
    id: d.id,
    title: d.title,
    topics: allTopics
      .filter((t) => t.documentId === d.id)
      .map((t) => ({ id: t.id, name: t.name })),
  }));

  const cardRows = await db
    .select({
      id: flashcards.id,
      documentId: flashcards.documentId,
      topicId: flashcards.topicId,
      question: flashcards.question,
      answer: flashcards.answer,
      explanation: flashcards.explanation,
      difficulty: flashcards.difficulty,
      sourceReference: flashcards.sourceReference,
      documentTitle: documents.title,
      topicName: topics.name,
    })
    .from(flashcards)
    .leftJoin(documents, eq(flashcards.documentId, documents.id))
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .where(eq(flashcards.userId, session.userId))
    .orderBy(desc(flashcards.createdAt));

  const initialFlashcards: FlashcardItem[] = cardRows;

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Smart Flashcards
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate, edit, and study source-grounded flashcards from your
          materials.
        </p>
      </div>
      <FlashcardsManager
        initialFlashcards={initialFlashcards}
        documents={docOptions}
      />
    </AppShell>
  );
}

export default function FlashcardsPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading your flashcards..." />}>
      <FlashcardsPageContent />
    </Suspense>
  );
}
