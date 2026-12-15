import { NextRequest, NextResponse } from "next/server";
import { setSession, upsertUser } from "@/lib/auth/session";
import { createWorkspaceForUser } from "@/lib/workspace";

export async function POST(req: NextRequest) {
  const email = process.env.DEMO_EMAIL || "demo@growthpilot.app";
  const user = await upsertUser(email, "Demo Founder", null);
  await createWorkspaceForUser(user.id, "Demo workspace");
  await setSession(user.id);
  return NextResponse.redirect(new URL("/", req.url), 303);
}

export async function GET(req: NextRequest) {
  return POST(req);
}
