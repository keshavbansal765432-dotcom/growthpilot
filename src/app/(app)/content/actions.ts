"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/auth/require";
import { createBrief, generateAssetsForBrief, scheduleAsset } from "@/lib/content/service";
import { publishScheduledPost } from "@/lib/publishing/dispatcher";
import { logAudit } from "@/lib/actions/audit";

export async function createBriefAction(input: { goal: string; angle: string }) {
  const ctx = await requireWorkspace();
  const brief = await createBrief({
    workspaceId: ctx.workspaceId,
    source: "manual",
    goal: input.goal,
    angle: input.angle,
  });
  const assets = await generateAssetsForBrief(ctx.workspaceId, brief.id);
  await logAudit({
    workspaceId: ctx.workspaceId,
    actor: "user",
    action: "content.generated",
    target: brief.id,
    meta: { assets: assets.length, angle: brief.angle },
  });
  revalidatePath("/content");
  return { ok: true, briefId: brief.id, assets: assets.length };
}

export async function regenerateBriefAction(briefId: string) {
  const ctx = await requireWorkspace();
  const assets = await generateAssetsForBrief(ctx.workspaceId, briefId);
  revalidatePath(`/content/${briefId}`);
  return { ok: true, assets: assets.length };
}

export async function scheduleAssetAction(assetId: string) {
  const ctx = await requireWorkspace();
  const postId = await scheduleAsset({ workspaceId: ctx.workspaceId, assetId, when: new Date() });
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "content.scheduled", target: assetId });
  revalidatePath("/calendar");
  revalidatePath("/content");
  return { ok: true, postId };
}

export async function publishAssetNowAction(assetId: string) {
  const ctx = await requireWorkspace();
  const postId = await scheduleAsset({ workspaceId: ctx.workspaceId, assetId, when: new Date() });
  const res = await publishScheduledPost(ctx.workspaceId, postId, { actor: "user" });
  revalidatePath("/calendar");
  revalidatePath("/content");
  revalidatePath("/activity");
  return { ok: res.ok, status: res.status, url: res.url, error: res.error };
}
