import { NextRequest, NextResponse } from "next/server";
import { execute } from "@/lib/db/client";
import { setSession } from "@/lib/auth/session";
import { createWorkspaceForUser } from "@/lib/workspace";
import { id } from "@/lib/utils/ids";

/**
 * Create a private, cookie-bound workspace without an external identity
 * provider. This keeps self-serve signup possible on any host; the account is
 * recoverable across devices only after signing in with Google.
 */
export async function POST(req: NextRequest) {
  const userId = id("user");
  const email = `${userId}@guest.growthpilot.local`;
  await execute("INSERT INTO users (id, email, name, image) VALUES ($1,$2,$3,NULL)", [
    userId,
    email,
    "New workspace",
  ]);
  await createWorkspaceForUser(userId, "My workspace");
  await setSession(userId);
  return NextResponse.redirect(new URL("/onboarding", req.url), 303);
}
