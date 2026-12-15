import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeGoogleCode } from "@/lib/auth/google";
import { setSession, upsertUser } from "@/lib/auth/session";
import { createWorkspaceForUser } from "@/lib/workspace";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("gp_oauth_state")?.value;

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.redirect(new URL("/login?error=oauth_state", req.url));
  }
  try {
    const info = await exchangeGoogleCode(code);
    const user = await upsertUser(info.email, info.name ?? null, info.picture ?? null);
    await createWorkspaceForUser(user.id, info.name ?? "My workspace");
    await setSession(user.id);
    jar.delete("gp_oauth_state");
    return NextResponse.redirect(new URL("/", req.url));
  } catch (e) {
    console.error("google callback failed", e);
    return NextResponse.redirect(new URL("/login?error=oauth_exchange", req.url));
  }
}
