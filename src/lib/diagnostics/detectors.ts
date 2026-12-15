import { one, query } from "@/lib/db/client";

export interface Finding {
  detector: string;
  severity: number;
  title: string;
  evidence: Record<string, any>;
  impact_paise: number;
  action_type: "send_sequence" | "publish_content" | "generate_content" | "capture_leads" | "manual";
}

interface Ctx {
  workspaceId: string;
  avgDealPaise: number;
}

const DAY = 86400_000;

async function totalLeads(workspaceId: string) {
  return (
    (await one<{ c: string }>("SELECT count(*)::text AS c FROM leads WHERE workspace_id = $1", [
      workspaceId,
    ]))?.c ?? "0"
  );
}

export async function detectSingleTouchLeak(ctx: Ctx): Promise<Finding | null> {
  const total = Number(await totalLeads(ctx.workspaceId));
  if (total < 10) return null;
  const row = await one<{ single: string }>(
    `SELECT count(*)::text AS single FROM leads l
     WHERE l.workspace_id = $1
       AND (SELECT count(*) FROM lead_events e WHERE e.lead_id = l.id AND e.kind = 'email_sent') = 1
       AND (SELECT count(*) FROM lead_events e WHERE e.lead_id = l.id AND e.kind = 'reply') = 0`,
    [ctx.workspaceId],
  );
  const single = Number(row?.single ?? 0);
  const share = single / total;
  if (share <= 0.6) return null;
  const sample = await query<{ id: string }>(
    `SELECT l.id FROM leads l
     WHERE l.workspace_id = $1
       AND (SELECT count(*) FROM lead_events e WHERE e.lead_id = l.id AND e.kind = 'email_sent') = 1
       AND (SELECT count(*) FROM lead_events e WHERE e.lead_id = l.id AND e.kind = 'reply') = 0
     LIMIT 6`,
    [ctx.workspaceId],
  );
  return {
    detector: "single_touch_leak",
    severity: 5,
    title: `${Math.round(share * 100)}% of leads get exactly one email and then silence`,
    evidence: {
      metric: "single_touch_share",
      value: Number(share.toFixed(2)),
      threshold: 0.6,
      single,
      total,
      sample_ids: sample.map((s) => s.id),
    },
    impact_paise: Math.round(single * ctx.avgDealPaise * 0.12),
    action_type: "send_sequence",
  };
}

export async function detectHighIntentNeglect(ctx: Ctx): Promise<Finding | null> {
  const stale = `now() - interval '7 days'`;
  const rows = await query<{ id: string; name: string; score: number; days: number }>(
    `SELECT l.id, l.name, s.score,
            COALESCE(EXTRACT(DAY FROM (now() - COALESCE(l.last_touch_at, l.created_at)))::int, 0) AS days
     FROM leads l JOIN lead_scores s ON s.lead_id = l.id
     WHERE l.workspace_id = $1 AND s.score > 70
       AND COALESCE(l.last_touch_at, l.created_at) < ${stale}
       AND l.stage NOT IN ('won','lost')
     ORDER BY s.score DESC LIMIT 20`,
    [ctx.workspaceId],
  );
  if (rows.length === 0) return null;
  return {
    detector: "high_intent_neglect",
    severity: 5,
    title: `${rows.length} hot leads (score > 70) have been untouched for 7+ days`,
    evidence: {
      metric: "stale_hot_leads",
      value: rows.length,
      threshold: 0,
      sample_ids: rows.slice(0, 6).map((r) => r.id),
      leads: rows.slice(0, 5).map((r) => ({ name: r.name, score: r.score, days: r.days })),
    },
    impact_paise: Math.round(rows.length * ctx.avgDealPaise * 0.18),
    action_type: "send_sequence",
  };
}

export async function detectStageBottleneck(ctx: Ctx): Promise<Finding | null> {
  const row = await one<{ replied: string; advanced: string }>(
    `SELECT
       count(*) FILTER (WHERE stage = 'replied')::text AS replied,
       count(*) FILTER (WHERE stage IN ('qualified','demo','won'))::text AS advanced
     FROM leads WHERE workspace_id = $1`,
    [ctx.workspaceId],
  );
  const replied = Number(row?.replied ?? 0);
  const advanced = Number(row?.advanced ?? 0);
  const denom = replied + advanced;
  if (denom < 8) return null;
  const conv = advanced / denom;
  if (conv >= 0.4) return null;
  return {
    detector: "stage_bottleneck",
    severity: 4,
    title: `Only ${Math.round(conv * 100)}% of replied leads ever reach a qualified conversation`,
    evidence: {
      metric: "replied_to_qualified",
      value: Number(conv.toFixed(2)),
      threshold: 0.4,
      replied,
      advanced,
    },
    impact_paise: Math.round(replied * ctx.avgDealPaise * 0.2),
    action_type: "generate_content",
  };
}

export async function detectChannelDeadWeight(ctx: Ctx): Promise<Finding | null> {
  const total = Number(await totalLeads(ctx.workspaceId));
  if (total < 20) return null;
  const rows = await query<{ source: string; c: number }>(
    `SELECT COALESCE(source,'unknown') AS source, count(*)::int AS c
     FROM leads WHERE workspace_id = $1 GROUP BY 1 ORDER BY c DESC`,
    [ctx.workspaceId],
  );
  const dead = rows.find((r) => r.c / total < 0.02 && r.source !== "content");
  if (!dead) return null;
  return {
    detector: "channel_dead_weight",
    severity: 2,
    title: `“${dead.source}” drives under 2% of your pipeline`,
    evidence: {
      metric: "channel_share",
      value: Number((dead.c / total).toFixed(3)),
      threshold: 0.02,
      channel: dead.source,
      leads: dead.c,
      total,
    },
    impact_paise: Math.round(ctx.avgDealPaise * 0.1),
    action_type: "manual",
  };
}

export async function detectContentPipelineGap(ctx: Ctx): Promise<Finding | null> {
  const row = await one<{ published: string; attributed: string }>(
    `SELECT
      (SELECT count(*) FROM scheduled_posts WHERE workspace_id = $1 AND status = 'published')::text AS published,
      (SELECT count(*) FROM leads WHERE workspace_id = $1 AND source = 'content')::text AS attributed`,
    [ctx.workspaceId],
  );
  const published = Number(row?.published ?? 0);
  const attributed = Number(row?.attributed ?? 0);
  if (published < 5 || attributed > 0) return null;
  return {
    detector: "content_pipeline_gap",
    severity: 4,
    title: `${published} posts published but zero leads attributed to content`,
    evidence: {
      metric: "content_attributed_leads",
      value: attributed,
      threshold: 1,
      published,
    },
    impact_paise: Math.round(ctx.avgDealPaise * 0.9),
    action_type: "capture_leads",
  };
}

export async function detectConcentrationRisk(ctx: Ctx): Promise<Finding | null> {
  const total = Number(await totalLeads(ctx.workspaceId));
  if (total < 10) return null;
  const row = await one<{ segment: string; c: number }>(
    `SELECT COALESCE(segment,'unknown') AS segment, count(*)::int AS c
     FROM leads WHERE workspace_id = $1 GROUP BY 1 ORDER BY c DESC LIMIT 1`,
    [ctx.workspaceId],
  );
  if (!row) return null;
  const share = row.c / total;
  if (share <= 0.5) return null;
  return {
    detector: "concentration_risk",
    severity: 3,
    title: `${Math.round(share * 100)}% of your pipeline comes from one segment (“${row.segment}”)`,
    evidence: {
      metric: "top_segment_share",
      value: Number(share.toFixed(2)),
      threshold: 0.5,
      segment: row.segment,
      leads: row.c,
      total,
    },
    impact_paise: Math.round(ctx.avgDealPaise * 0.3),
    action_type: "generate_content",
  };
}

export async function detectCadenceGap(ctx: Ctx): Promise<Finding | null> {
  const row = await one<{ recent: string }>(
    `SELECT count(*)::text AS recent FROM scheduled_posts
     WHERE workspace_id = $1 AND status = 'published' AND scheduled_for > now() - interval '14 days'`,
    [ctx.workspaceId],
  );
  const recent = Number(row?.recent ?? 0);
  if (recent >= 3) return null;
  return {
    detector: "cadence_gap",
    severity: 2,
    title: `Only ${recent} post${recent === 1 ? "" : "s"} published in the last 14 days`,
    evidence: { metric: "posts_last_14d", value: recent, threshold: 3 },
    impact_paise: Math.round(ctx.avgDealPaise * 0.25),
    action_type: "publish_content",
  };
}
