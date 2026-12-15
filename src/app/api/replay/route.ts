import { NextRequest, NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth/require";
import { one } from "@/lib/db/client";
import type { BusinessProfile } from "@/lib/db/types";
import { seedWorkspace } from "@/lib/seed/seed";
import { logAudit } from "@/lib/actions/audit";

/**
 * Demo safety valve: re-seed the current workspace from its profile.
 * Useful when a live demo has drifted, or as an offline "replay".
 */
export async function POST(req: NextRequest) {
  const ctx = await requireWorkspace();
  const profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id=$1", [
    ctx.workspaceId,
  ]);
  if (!profile) return NextResponse.redirect(new URL("/onboarding", req.url), 303);
  await seedWorkspace(ctx.workspaceId, profile);
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "demo.reseeded" });
  return NextResponse.redirect(new URL("/", req.url), 303);
}

export async function GET(req: NextRequest) {
  return POST(req);
}
