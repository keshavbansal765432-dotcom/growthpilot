import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/auth/require";
import { createBrief, generateAssetsForBrief } from "@/lib/content/service";

export async function POST() {
  const ctx = await requireWorkspace();
  const brief = await createBrief({
    workspaceId: ctx.workspaceId,
    source: "manual",
    goal: "generate qualified leads",
    angle: "proof-led follow-up",
  });
  const assets = await generateAssetsForBrief(ctx.workspaceId, brief.id);
  return NextResponse.json({
    ok: true,
    briefId: brief.id,
    summary: `${assets.length} assets generated`,
    assets: assets.length,
  });
}
