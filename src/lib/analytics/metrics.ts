import { one, query } from "@/lib/db/client";
import { getPublishingSettings } from "@/lib/publishing/policy";

export interface MetricFactor {
  key: string;
  label: string;
  points: number;
  max: number;
  detail: string;
}

export interface DashboardMetrics {
  totalLeads: number;
  hotLeads: number;
  staleHot: number;
  pipelinePaise: number;
  avgDealPaise: number;
  replies30: number;
  meetings30: number;
  postsPublished30: number;
  postsLast14: number;
  growthScore: number;
  growthFactors: MetricFactor[];
  singleTouchShare: number;
  funnel: { stage: string; count: number }[];
  alerts: number;
}

export async function getDashboardMetrics(workspaceId: string): Promise<DashboardMetrics> {
  const settings = await getPublishingSettings(workspaceId);
  const avg = settings.avg_deal_paise;

  const totals = await one<{
    total: string;
    hot: string;
    stale: string;
    qualified: string;
    replied: string;
    won: string;
    single: string;
  }>(
    `SELECT
      (SELECT count(*) FROM leads WHERE workspace_id=$1)::text AS total,
      (SELECT count(*) FROM leads l JOIN lead_scores s ON s.lead_id=l.id WHERE l.workspace_id=$1 AND s.score>70)::text AS hot,
      (SELECT count(*) FROM leads l JOIN lead_scores s ON s.lead_id=l.id WHERE l.workspace_id=$1 AND s.score>70 AND COALESCE(l.last_touch_at,l.created_at) < now() - interval '7 days' AND l.stage NOT IN ('won','lost'))::text AS stale,
      (SELECT count(*) FROM leads WHERE workspace_id=$1 AND stage='qualified')::text AS qualified,
      (SELECT count(*) FROM leads WHERE workspace_id=$1 AND stage='replied')::text AS replied,
      (SELECT count(*) FROM leads WHERE workspace_id=$1 AND stage='won')::text AS won,
      (SELECT count(*) FROM leads l WHERE l.workspace_id=$1
        AND (SELECT count(*) FROM lead_events e WHERE e.lead_id=l.id AND e.kind='email_sent')=1
        AND (SELECT count(*) FROM lead_events e WHERE e.lead_id=l.id AND e.kind='reply')=0)::text AS single`,
    [workspaceId],
  );

  const total = Number(totals?.total ?? 0);
  const hot = Number(totals?.hot ?? 0);
  const stale = Number(totals?.stale ?? 0);
  const qualified = Number(totals?.qualified ?? 0);
  const replied = Number(totals?.replied ?? 0);
  const won = Number(totals?.won ?? 0);
  const single = Number(totals?.single ?? 0);

  const events = await one<{ replies: string; meetings: string }>(
    `SELECT
      count(*) FILTER (WHERE kind='reply' AND occurred_at > now() - interval '30 days')::text AS replies,
      count(*) FILTER (WHERE kind='meeting' AND occurred_at > now() - interval '30 days')::text AS meetings
     FROM lead_events WHERE workspace_id=$1`,
    [workspaceId],
  );

  const posts = await one<{ pub30: string; last14: string }>(
    `SELECT
      count(*) FILTER (WHERE status='published' AND scheduled_for > now() - interval '30 days')::text AS pub30,
      count(*) FILTER (WHERE status='published' AND scheduled_for > now() - interval '14 days')::text AS last14
     FROM scheduled_posts WHERE workspace_id=$1`,
    [workspaceId],
  );

  const funnelRows = await query<{ stage: string; c: string }>(
    "SELECT stage, count(*)::text AS c FROM leads WHERE workspace_id=$1 GROUP BY stage",
    [workspaceId],
  );
  const order = ["new", "contacted", "replied", "qualified", "demo", "won"];
  const funnelMap = new Map(funnelRows.map((r) => [r.stage, Number(r.c)]));
  const funnel = order.map((stage) => ({ stage, count: funnelMap.get(stage) ?? 0 }));

  const singleShare = total ? single / total : 0;
  const followUpPoints = Math.round((1 - singleShare) * 25);
  const coveragePoints = hot === 0 ? 25 : Math.round((1 - stale / hot) * 25);
  const cadencePoints = Math.round(Math.min(1, Number(posts?.last14 ?? 0) / 3) * 25);
  const conversionPoints = Math.round(
    Math.min(1, ((qualified + won) / Math.max(1, replied + qualified + won)) * 1.4) * 25,
  );
  const growthScore = followUpPoints + coveragePoints + cadencePoints + conversionPoints;

  const pipelinePaise = (qualified + won) * avg;
  const alerts = await one<{ c: string }>("SELECT count(*)::text AS c FROM diagnostics WHERE workspace_id=$1", [
    workspaceId,
  ]);

  return {
    totalLeads: total,
    hotLeads: hot,
    staleHot: stale,
    pipelinePaise,
    avgDealPaise: avg,
    replies30: Number(events?.replies ?? 0),
    meetings30: Number(events?.meetings ?? 0),
    postsPublished30: Number(posts?.pub30 ?? 0),
    postsLast14: Number(posts?.last14 ?? 0),
    growthScore,
    singleTouchShare: singleShare,
    funnel,
    alerts: Number(alerts?.c ?? 0),
    growthFactors: [
      {
        key: "followup",
        label: "Follow-up discipline",
        points: followUpPoints,
        max: 25,
        detail: `${Math.round((1 - singleShare) * 100)}% of leads get more than one touch`,
      },
      {
        key: "coverage",
        label: "Hot-lead coverage",
        points: coveragePoints,
        max: 25,
        detail: stale === 0 ? "No hot lead is going cold" : `${stale} hot leads are going cold`,
      },
      {
        key: "cadence",
        label: "Content cadence",
        points: cadencePoints,
        max: 25,
        detail: `${Number(posts?.last14 ?? 0)} posts in the last 14 days (target 3)`,
      },
      {
        key: "conversion",
        label: "Funnel conversion",
        points: conversionPoints,
        max: 25,
        detail: `${qualified + won} advanced of ${replied + qualified + won} in conversation`,
      },
    ],
  };
}

export async function getChannelAttribution(workspaceId: string) {
  const rows = await query<{ source: string; leads: string; won: string }>(
    `SELECT COALESCE(source,'unknown') AS source, count(*)::text AS leads,
       count(*) FILTER (WHERE stage='won')::text AS won
     FROM leads WHERE workspace_id=$1 GROUP BY 1 ORDER BY count(*) DESC`,
    [workspaceId],
  );
  const settings = await getPublishingSettings(workspaceId);
  return rows.map((r) => ({
    source: r.source,
    leads: Number(r.leads),
    won: Number(r.won),
    revenuePaise: Number(r.won) * settings.avg_deal_paise,
  }));
}

export async function getContentEngagement(workspaceId: string) {
  const row = await one<{ posts: string; impressions: string; clicks: string; likes: string }>(
    `SELECT count(*)::text AS posts,
       COALESCE(sum(pm.impressions),0)::text AS impressions,
       COALESCE(sum(pm.clicks),0)::text AS clicks,
       COALESCE(sum(pm.likes),0)::text AS likes
     FROM scheduled_posts sp LEFT JOIN post_metrics pm ON pm.scheduled_post_id=sp.id
     WHERE sp.workspace_id=$1 AND sp.status='published'`,
    [workspaceId],
  );
  const impressions = Number(row?.impressions ?? 0);
  const clicks = Number(row?.clicks ?? 0);
  return {
    posts: Number(row?.posts ?? 0),
    impressions,
    clicks,
    likes: Number(row?.likes ?? 0),
    ctr: impressions ? clicks / impressions : 0,
  };
}

export async function getForecast(workspaceId: string) {
  const settings = await getPublishingSettings(workspaceId);
  const m = await getDashboardMetrics(workspaceId);
  const expectedMeetings = Math.round(m.hotLeads * 0.18);
  const expectedRevenue = expectedMeetings * settings.avg_deal_paise * 0.35;
  const low = Math.round(expectedRevenue * 0.6);
  const high = Math.round(expectedRevenue * 1.6);
  return { expectedMeetings, expectedRevenue, low, high, hotLeads: m.hotLeads };
}

export async function getWeeklyActivity(workspaceId: string) {
  return query<{ day: string; replies: string; sends: string }>(
    `SELECT to_char(occurred_at, 'Dy') AS day,
       count(*) FILTER (WHERE kind='reply')::text AS replies,
       count(*) FILTER (WHERE kind='email_sent')::text AS sends
     FROM lead_events
     WHERE workspace_id=$1 AND occurred_at > now() - interval '7 days'
     GROUP BY 1`,
    [workspaceId],
  );
}
