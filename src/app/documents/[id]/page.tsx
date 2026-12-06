import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import {
  ArrowLeft,
  BookMarked,
  FileText,
  Layers,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function DocumentDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const db = getDb();

  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, session.userId)))
    .limit(1);

  if (!doc) {
    notFound();
  }

  const allTopics = await db
    .select()
    .from(topics)
    .where(eq(topics.documentId, doc.id))
    .orderBy(asc(topics.createdAt));

  const [chunkAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(documentChunks)
    .where(eq(documentChunks.documentId, doc.id));

  const parentTopics = allTopics.filter((t) => !t.parentTopicId);
  const subtopicsByParent = new Map<string, typeof allTopics>();
  for (const t of allTopics) {
    if (t.parentTopicId) {
      const list = subtopicsByParent.get(t.parentTopicId) ?? [];
      list.push(t);
      subtopicsByParent.set(t.parentTopicId, list);
    }
  }

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-8">
        <Link
          href="/documents"
          className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Documents
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground">
              {doc.title}
            </h1>
            <p className="mt-1 text-base text-muted-foreground tabular-nums">
              {doc.originalFilename} · {doc.pageCount ?? 1} pages/slides ·{" "}
              {chunkAgg?.count ?? 0} indexed sections
            </p>
          </div>
          {doc.processingStatus === "completed" ? (
            <Badge variant="success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Processed
            </Badge>
          ) : doc.processingStatus === "failed" ? (
            <Badge variant="destructive">
              <AlertCircle className="h-3.5 w-3.5" />
              Failed
            </Badge>
          ) : (
            <Badge variant="warning">
              <Clock className="h-3.5 w-3.5" />
              {doc.processingStatus}
            </Badge>
          )}
        </div>
      </div>

      <div className="space-y-8">
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-primary" />
            <h2 className="font-heading text-xl font-extrabold text-foreground">
              Structured Knowledge Outline ({parentTopics.length} topics)
            </h2>
          </div>

          {parentTopics.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-base text-muted-foreground">
                No topics extracted for this document yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-5">
              {parentTopics.map((topic) => {
                const subs = subtopicsByParent.get(topic.id) ?? [];
                const defs = topic.keyDefinitions ?? [];
                return (
                  <Card key={topic.id}>
                    <CardHeader>
                      <CardTitle className="text-xl">{topic.name}</CardTitle>
                      {topic.description && (
                        <CardDescription className="reading-width text-base">
                          {topic.description}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {defs.length > 0 && (
                        <div className="space-y-2.5">
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Key Definitions &amp; Concepts
                          </p>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {defs.map((d, i) => (
                              <div
                                key={i}
                                className="rounded-xl border border-border bg-secondary/50 p-4 text-sm leading-relaxed"
                              >
                                <span className="font-bold text-foreground">
                                  {d.term}:{" "}
                                </span>
                                <span className="text-muted-foreground">
                                  {d.definition}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {subs.length > 0 && (
                        <div className="space-y-2.5">
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            <Layers className="h-3.5 w-3.5" />
                            Subtopics
                          </p>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {subs.map((sub) => (
                              <div
                                key={sub.id}
                                className="rounded-xl border border-border bg-card p-4"
                              >
                                <p className="text-sm font-bold text-foreground">
                                  {sub.name}
                                </p>
                                {sub.description && (
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    {sub.description}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {doc.extractedText && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-4 w-4 text-primary" />
                Extracted Study Material Text
              </CardTitle>
              <CardDescription>
                Full text used for flashcards, quizzes, and tutor answers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="max-h-96 overflow-y-auto rounded-xl border border-border bg-background p-5">
                <div className="reading-width whitespace-pre-wrap text-base leading-relaxed text-foreground">
                  {doc.extractedText}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

export default function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<WorkspaceLoader title="Loading document outline..." />}
    >
      <DocumentDetailContent params={params} />
    </Suspense>
  );
}
