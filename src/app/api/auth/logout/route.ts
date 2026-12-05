import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { createRouteLogger } from "@/lib/logger";

export async function POST() {
  const log = createRouteLogger("POST /api/auth/logout");
  await clearSessionCookie();
  log.info("User signed out");
  return NextResponse.json({ success: true });
}
