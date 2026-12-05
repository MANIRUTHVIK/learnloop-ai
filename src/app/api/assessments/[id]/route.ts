import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assessments } from "@/db/schema";
import { getSession } from "@/lib/auth/session";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const deleted = await db
    .delete(assessments)
    .where(and(eq(assessments.id, id), eq(assessments.userId, session.userId)))
    .returning({ id: assessments.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Assessment not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, id: deleted[0].id });
}
