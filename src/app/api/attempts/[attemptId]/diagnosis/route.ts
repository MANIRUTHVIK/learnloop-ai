import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getOrCreateAttemptDiagnosis } from "@/lib/learning/diagnosis";
import { createRouteLogger } from "@/lib/logger";

export async function POST(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const log = createRouteLogger("POST /api/attempts/[attemptId]/diagnosis");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { attemptId } = await context.params;

  try {
    const result = await getOrCreateAttemptDiagnosis({
      attemptId,
      userId: session.userId,
    });
    log.info("Served performance diagnosis", {
      attemptId,
      cached: result.cached,
    });
    return NextResponse.json(result);
  } catch (error) {
    log.error("Diagnosis generation failed", error, { attemptId });
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate performance diagnosis.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
