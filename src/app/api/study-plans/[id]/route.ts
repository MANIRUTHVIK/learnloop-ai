import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { studyPlans } from "@/db/schema";
import { getSession } from "@/lib/auth/session";

const toggleItemSchema = z.object({
  itemId: z.string().uuid(),
  completed: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = toggleItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const db = getDb();
  const [plan] = await db
    .select()
    .from(studyPlans)
    .where(and(eq(studyPlans.id, id), eq(studyPlans.userId, session.userId)))
    .limit(1);

  if (!plan) {
    return NextResponse.json(
      { error: "Study plan not found" },
      { status: 404 }
    );
  }

  const updatedItems = plan.items.map((item) =>
    item.id === parsed.data.itemId
      ? { ...item, completed: parsed.data.completed }
      : item
  );

  const [updated] = await db
    .update(studyPlans)
    .set({ items: updatedItems, updatedAt: new Date() })
    .where(eq(studyPlans.id, plan.id))
    .returning();

  return NextResponse.json({ studyPlan: updated });
}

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
    .delete(studyPlans)
    .where(and(eq(studyPlans.id, id), eq(studyPlans.userId, session.userId)))
    .returning({ id: studyPlans.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Study plan not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
