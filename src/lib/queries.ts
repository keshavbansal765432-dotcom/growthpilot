import { one, query } from "@/lib/db/client";

export async function recentActivity(workspaceId: string, limit = 8) {
  return query<{ id: string; actor: string; action: string; target: string | null; meta: any; created_at: string }>(
    "SELECT * FROM audit_logs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT $2",
    [workspaceId, limit],
  );
}

export async function upcomingPosts(workspaceId: string, limit = 6) {
  return query<{
    id: string;
    channel: string;
    scheduled_for: string;
    status: string;
    external_url: string | null;
    body: string;
  }>(
    `SELECT sp.id, sp.channel, sp.scheduled_for, sp.status, sp.external_url, ca.body
     FROM scheduled_posts sp JOIN content_assets ca ON ca.id = sp.asset_id
     WHERE sp.workspace_id=$1 AND sp.status IN ('queued','awaiting_approval','published')
     ORDER BY sp.scheduled_for DESC LIMIT $2`,
    [workspaceId, limit],
  );
}

export async function calendarPosts(workspaceId: string) {
  return query<{
    id: string;
    channel: string;
    scheduled_for: string;
    status: string;
    external_url: string | null;
    error: string | null;
    undo_until: string | null;
    body: string;
    asset_id: string;
  }>(
    `SELECT sp.*, ca.body FROM scheduled_posts sp JOIN content_assets ca ON ca.id=sp.asset_id
     WHERE sp.workspace_id=$1 ORDER BY sp.scheduled_for DESC`,
    [workspaceId],
  );
}

export async function inboxMessages(workspaceId: string) {
  return query<{
    id: string;
    lead_id: string | null;
    channel: string;
    subject: string | null;
    body: string | null;
    status: string;
    created_at: string;
    lead_name: string | null;
    lead_email: string | null;
  }>(
    `SELECT m.*, l.name AS lead_name, l.email AS lead_email
     FROM messages m LEFT JOIN leads l ON l.id=m.lead_id
     WHERE m.workspace_id=$1 ORDER BY m.created_at DESC LIMIT 60`,
    [workspaceId],
  );
}

export async function getDigest(workspaceId: string) {
  return one<{ id: string; week_of: string; body_md: string; stats: any; created_at: string }>(
    "SELECT * FROM digests WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 1",
    [workspaceId],
  );
}

export async function leadsWithScores(workspaceId: string, opts?: { stage?: string; q?: string; limit?: number }) {
  const limit = opts?.limit ?? 200;
  const params: any[] = [workspaceId];
  let where = "l.workspace_id = $1";
  if (opts?.stage && opts.stage !== "all") {
    params.push(opts.stage);
    where += ` AND l.stage = $${params.length}`;
  }
  if (opts?.q) {
    params.push(`%${opts.q}%`);
    where += ` AND (l.name ILIKE $${params.length} OR l.company ILIKE $${params.length} OR l.email ILIKE $${params.length})`;
  }
  params.push(limit);
  return query<{
    id: string;
    name: string;
    email: string;
    company: string | null;
    industry: string | null;
    stage: string;
    segment: string | null;
    source: string | null;
    last_touch_at: string | null;
    score: number | null;
    confidence: string | null;
  }>(
    `SELECT l.id, l.name, l.email, l.company, l.industry, l.stage, l.segment, l.source, l.last_touch_at,
            s.score, s.confidence
     FROM leads l LEFT JOIN lead_scores s ON s.lead_id=l.id
     WHERE ${where}
     ORDER BY COALESCE(s.score,0) DESC, l.created_at DESC
     LIMIT $${params.length}`,
    params,
  );
}

export async function listSequences(workspaceId: string) {
  return query<{ id: string; name: string; steps: any[]; created_at: string }>(
    "SELECT * FROM sequences WHERE workspace_id=$1 ORDER BY created_at",
    [workspaceId],
  );
}
