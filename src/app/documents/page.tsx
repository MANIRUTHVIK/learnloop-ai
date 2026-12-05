import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { documents, documentChunks, topics } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { getMaxDocumentSizeBytes } from "@/lib/storage/validation";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import {
  DocumentsManager,
  type DocumentItem,
} from "@/components/documents-manager";

async function DocumentsPageContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const db = getDb();
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      originalFilename: documents.originalFilename,
      mimeType: documents.mimeType,
      fileSize: documents.fileSize,
      pageCount: documents.pageCount,
      processingStatus: documents.processingStatus,
      processingError: documents.processingError,
      createdAt: documents.createdAt,
      topicCount: sql<number>`(select count(*)::int from ${topics} where ${topics.documentId} = ${documents.id})`,
      chunkCount: sql<number>`(select count(*)::int from ${documentChunks} where ${documentChunks.documentId} = ${documents.id})`,
    })
    .from(documents)
    .where(eq(documents.userId, session.userId))
    .orderBy(desc(documents.createdAt));

  const initialDocuments: DocumentItem[] = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  const maxSizeMb = Math.round(getMaxDocumentSizeBytes() / (1024 * 1024));

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Documents &amp; Knowledge Base
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload study materials to extract topics, key definitions, and
          semantic vector chunks.
        </p>
      </div>
      <DocumentsManager
        initialDocuments={initialDocuments}
        maxSizeMb={maxSizeMb}
      />
    </AppShell>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading your documents..." />}>
      <DocumentsPageContent />
    </Suspense>
  );
}
