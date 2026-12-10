import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { AuthError } from "@/lib/auth";

export function handleApiError(err: unknown) {
  unstable_rethrow(err);
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Internal server error" },
    { status: 500 }
  );
}
