import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { assessments, documents, quizAttempts, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  AssessmentsManager,
  type AssessmentItem,
  type TopicGroup,
} from "@/components/assessments-manager";

async function AssessmentsPageContent() {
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

  const topicGroups: TopicGroup[] = processedDocs
    .map((d) => ({
      documentId: d.id,
      documentTitle: d.title,
      topics: allTopics
        .filter((t) => t.documentId === d.id)
        .map((t) => ({ id: t.id, name: t.name })),
    }))
    .filter((g) => g.topics.length > 0);

  const assessmentRows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      difficulty: assessments.difficulty,
      questionCount: assessments.questionCount,
      durationMinutes: assessments.durationMinutes,
      questionTypes: assessments.questionTypes,
      createdAt: assessments.createdAt,
      attemptCount: sql<number>`(select count(*)::int from ${quizAttempts} where ${quizAttempts.assessmentId} = ${assessments.id})`,
      bestScore: sql<number | null>`(select max(${quizAttempts.score}) from ${quizAttempts} where ${quizAttempts.assessmentId} = ${assessments.id} and ${quizAttempts.status} = 'completed')`,
    })
    .from(assessments)
    .where(eq(assessments.userId, session.userId))
    .orderBy(desc(assessments.createdAt));

  const initialAssessments: AssessmentItem[] = assessmentRows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Assessments &amp; Quizzes
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate custom assessments from your study topics and test your
          understanding.
        </p>
      </div>
      <AssessmentsManager
        initialAssessments={initialAssessments}
        topicGroups={topicGroups}
      />
    </AppShell>
  );
}

export default function AssessmentsPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading assessments..." />}>
      <AssessmentsPageContent />
    </Suspense>
  );
}
