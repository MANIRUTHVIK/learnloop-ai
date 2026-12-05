import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { ArrowLeft, BookMarked, FileText, Layers } from "lucide-react";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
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
      <div className="mb-6">
        <Link
          href="/documents"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Documents
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {doc.title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {doc.originalFilename} · {doc.pageCount ?? 1} pages/slides ·{" "}
              {chunkAgg?.count ?? 0} indexed chunks
            </p>
          </div>
          <Badge
            variant={
              doc.processingStatus === "completed"
                ? "success"
                : doc.processingStatus === "failed"
                  ? "destructive"
                  : "secondary"
            }
          >
            {doc.processingStatus}
          </Badge>
        </div>
      </div>

      <div className="space-y-6">
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">
              Structured Knowledge Outline ({parentTopics.length} topics)
            </h2>
          </div>

          {parentTopics.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No topics extracted for this document yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {parentTopics.map((topic) => {
                const subs = subtopicsByParent.get(topic.id) ?? [];
                const defs = topic.keyDefinitions ?? [];
                return (
                  <Card key={topic.id}>
                    <CardHeader>
                      <CardTitle className="text-base">{topic.name}</CardTitle>
                      {topic.description && (
                        <CardDescription>{topic.description}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {defs.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Key Definitions &amp; Concepts
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {defs.map((d, i) => (
                              <div
                                key={i}
                                className="rounded-lg border border-border bg-secondary/40 p-3 text-sm"
                              >
                                <span className="font-semibold text-foreground">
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
                        <div className="space-y-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            <Layers className="h-3.5 w-3.5" />
                            Subtopics
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {subs.map((sub) => (
                              <div
                                key={sub.id}
                                className="rounded-lg border border-border p-3"
                              >
                                <p className="text-sm font-medium">{sub.name}</p>
                                {sub.description && (
                                  <p className="mt-1 text-xs text-muted-foreground">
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
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-primary" />
                Extracted Text Preview
              </CardTitle>
              <CardDescription>
                Extracted study material text
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-secondary/30 p-4 font-sans text-xs leading-relaxed text-foreground">
                {doc.extractedText}
              </pre>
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
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading document outline...
        </div>
      }
    >
      <DocumentDetailContent params={params} />
    </Suspense>
  );
}
