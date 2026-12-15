import { execute, one, query } from "@/lib/db/client";
import type { Channel } from "@/lib/db/types";
import { logAudit } from "@/lib/actions/audit";
import { deleteBlueskyPost, postToBluesky } from "./bluesky";
import { deleteLinkedInPost, postToLinkedIn } from "./linkedin";
import { getPublishingSettings, type Policy } from "./policy";

export interface DispatchResult {
  ok: boolean;
  status: string;
  url?: string;
  error?: string;
}

interface PostRow {
  id: string;
  workspace_id: string;
  asset_id: string;
  channel: Channel;
  scheduled_for: string;
  status: string;
  external_url: string | null;
  external_id: string | null;
  external_meta: Record<string, any>;
  body: string;
}

async function loadPost(workspaceId: string, postId: string): Promise<PostRow | null> {
  return one<PostRow>(
    `SELECT sp.*, ca.body FROM scheduled_posts sp
     JOIN content_assets ca ON ca.id = sp.asset_id
     WHERE sp.id = $1 AND sp.workspace_id = $2`,
    [postId, workspaceId],
  );
}

function policyFor(settings: Record<string, Policy>, channel: Channel): Policy {
  return settings[channel] ?? "off";
}

export async function publishScheduledPost(
  workspaceId: string,
  postId: string,
  opts: { force?: boolean; actor?: "user" | "agent" } = {},
): Promise<DispatchResult> {
  const post = await loadPost(workspaceId, postId);
  if (!post) return { ok: false, status: "missing", error: "Post not found" };

  const settings = await getPublishingSettings(workspaceId);
  const policy = policyFor(settings.publishing, post.channel);

  if (policy === "off") {
    await execute("UPDATE scheduled_posts SET status='blocked', error=$2, updated_at=now() WHERE id=$1", [
      post.id,
      "Channel is turned off in Settings → Publishing.",
    ]);
    return { ok: false, status: "blocked", error: "Channel is off" };
  }

  if (policy === "approval" && !opts.force) {
    await execute("UPDATE scheduled_posts SET status='awaiting_approval', updated_at=now() WHERE id=$1", [
      post.id,
    ]);
    await logAudit({
      workspaceId,
      actor: "agent",
      action: "post.awaiting_approval",
      target: post.id,
      meta: { channel: post.channel, policy },
    });
    return { ok: true, status: "awaiting_approval" };
  }

  let result: { ok: boolean; url?: string; externalId?: string; meta?: Record<string, any>; error?: string };
  if (post.channel === "bluesky") {
    result = await postToBluesky(workspaceId, post.body);
  } else if (post.channel === "linkedin") {
    result = await postToLinkedIn(workspaceId, post.body);
  } else if (post.channel === "instagram") {
    result = { ok: false, error: "Instagram publishing needs Meta app review. Status is honest: pending." };
  } else {
    result = { ok: false, error: `Publishing to ${post.channel} is not supported yet.` };
  }

  if (!result.ok) {
    await execute("UPDATE scheduled_posts SET status='failed', error=$2, updated_at=now() WHERE id=$1", [
      post.id,
      result.error ?? "Unknown error",
    ]);
    await logAudit({
      workspaceId,
      actor: opts.actor ?? "agent",
      action: "post.failed",
      target: post.id,
      meta: { channel: post.channel, error: result.error },
    });
    return { ok: false, status: "failed", error: result.error };
  }

  const undoUntil = new Date(Date.now() + settings.undo_window_min * 60_000);
  await execute(
    `UPDATE scheduled_posts SET status='published', external_url=$2, external_id=$3, external_meta=$4,
       undo_until=$5, error=NULL, updated_at=now() WHERE id=$1`,
    [post.id, result.url ?? null, result.externalId ?? null, result.meta ?? {}, undoUntil],
  );

  await logAudit({
    workspaceId,
    actor: opts.actor ?? "agent",
    action: "post.published",
    target: post.id,
    meta: { channel: post.channel, url: result.url, policy, forced: Boolean(opts.force) },
  });

  return { ok: true, status: "published", url: result.url };
}

export async function undoPublishedPost(workspaceId: string, postId: string): Promise<DispatchResult> {
  const post = await loadPost(workspaceId, postId);
  if (!post) return { ok: false, status: "missing", error: "Post not found" };
  if (post.status !== "published") {
    return { ok: false, status: post.status, error: "Only a published post can be undone." };
  }

  let result: { ok: boolean; error?: string } = { ok: true };
  const externalId = post.external_id ?? post.external_meta?.uri ?? post.external_meta?.urn;
  if (post.channel === "bluesky" && externalId) {
    result = await deleteBlueskyPost(workspaceId, externalId);
  } else if (post.channel === "linkedin" && externalId) {
    result = await deleteLinkedInPost(workspaceId, externalId);
  }

  if (!result.ok) {
    await logAudit({
      workspaceId,
      actor: "user",
      action: "post.undo_failed",
      target: post.id,
      meta: { error: result.error },
    });
    return { ok: false, status: "failed", error: result.error };
  }

  await execute(
    "UPDATE scheduled_posts SET status='undone', undo_until=NULL, updated_at=now() WHERE id=$1",
    [post.id],
  );
  await logAudit({ workspaceId, actor: "user", action: "post.undone", target: post.id });
  return { ok: true, status: "undone" };
}

export async function publishDuePosts(workspaceId?: string) {
  const rows = workspaceId
    ? await query<{ id: string; workspace_id: string }>(
        "SELECT id, workspace_id FROM scheduled_posts WHERE workspace_id=$1 AND status='queued' AND scheduled_for <= now()",
        [workspaceId],
      )
    : await query<{ id: string; workspace_id: string }>(
        "SELECT id, workspace_id FROM scheduled_posts WHERE status='queued' AND scheduled_for <= now()",
      );
  const results: DispatchResult[] = [];
  for (const row of rows) {
    results.push(await publishScheduledPost(row.workspace_id, row.id, { actor: "agent" }));
  }
  return { processed: rows.length, results };
}
