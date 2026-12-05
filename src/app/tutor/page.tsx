import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell";
import { WorkspaceLoader } from "@/components/workspace-loader";
import { AiTutorChat } from "@/components/ai-tutor-chat";

async function TutorPageContent() {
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

  return (
    <AppShell user={{ name: session.name, email: session.email }}>
      <AiTutorChat documents={processedDocs} />
    </AppShell>
  );
}

export default function TutorPage() {
  return (
    <Suspense fallback={<WorkspaceLoader title="Loading AI Tutor..." />}>
      <TutorPageContent />
    </Suspense>
  );
}
