import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { withApiHandler } from "@/lib/api-helpers";
import { NO_STORE_HEADERS } from "../_lib/session-user";

/** POST /api/auth/logout: clears the session cookie. Idempotent. */
export const POST = withApiHandler(async () => {
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
});
