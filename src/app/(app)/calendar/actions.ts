"use server";

import { revalidatePath } from "next/cache";
import { execute } from "@/lib/db/client";
import { requireWorkspace } from "@/lib/auth/require";
import { publishDuePosts, publishScheduledPost, undoPublishedPost } from "@/lib/publishing/dispatcher";
import { logAudit } from "@/lib/actions/audit";

export async function publishPostAction(postId: string, force = false) {
  const ctx = await requireWorkspace();
  const res = await publishScheduledPost(ctx.workspaceId, postId, { force, actor: "user" });
  revalidatePath("/calendar");
  revalidatePath("/activity");
  revalidatePath("/");
  return res;
}

export async function undoPostAction(postId: string) {
  const ctx = await requireWorkspace();
  const res = await undoPublishedPost(ctx.workspaceId, postId);
  revalidatePath("/calendar");
  revalidatePath("/activity");
  return res;
}

export async function reschedulePostAction(postId: string, iso: string) {
  const ctx = await requireWorkspace();
  await execute("UPDATE scheduled_posts SET scheduled_for=$2, status='queued', updated_at=now() WHERE id=$1 AND workspace_id=$3", [
    postId,
    new Date(iso),
    ctx.workspaceId,
  ]);
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "post.rescheduled", target: postId, meta: { iso } });
  revalidatePath("/calendar");
  return { ok: true };
}

export async function runSchedulerAction() {
  const ctx = await requireWorkspace();
  const res = await publishDuePosts(ctx.workspaceId);
  revalidatePath("/calendar");
  revalidatePath("/activity");
  return res;
}
