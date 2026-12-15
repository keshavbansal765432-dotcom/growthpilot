import type { BusinessProfile, Lead, LeadEvent } from "@/lib/db/types";
import { INTENT_WEIGHTS, STAGE_VALUE } from "./constants";

export interface Features {
  intent: number;
  engagement: number;
  icp: number;
  recency: number;
  stage: number;
  negatives: number;
  negativeReasons: { key: string; label: string; points: number }[];
  counts: {
    events: number;
    pageViews: number;
    opens: number;
    clicks: number;
    replies: number;
    outbound: number;
    daysSinceTouch: number;
  };
  icpDetail: { industry: boolean; size: boolean; geography: boolean };
}

const DAY = 86400_000;

function daysBetween(a: Date, b: Date) {
  return Math.max(0, (b.getTime() - a.getTime()) / DAY);
}

export function computeFeatures(
  lead: Lead,
  events: LeadEvent[],
  profile: BusinessProfile | null,
  now = new Date(),
): Features {
  const sorted = [...events].sort(
    (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
  );

  // intent — weighted page views, capped
  let intentRaw = 0;
  let pageViews = 0;
  for (const e of sorted) {
    if (e.kind !== "page_view") continue;
    pageViews++;
    const path = String(e.payload?.path ?? "/");
    intentRaw += INTENT_WEIGHTS[path] ?? 0.05;
  }
  const intent = Math.min(1, intentRaw);

  // engagement — opens / clicks / replies, capped
  let opens = 0;
  let clicks = 0;
  let replies = 0;
  let outbound = 0;
  let formSubmits = 0;
  for (const e of sorted) {
    if (e.kind === "email_open") opens++;
    if (e.kind === "email_click") clicks++;
    if (e.kind === "reply") replies++;
    if (e.kind === "email_sent") outbound++;
    if (e.kind === "form") formSubmits++;
  }
  const engagement = Math.min(1, opens * 0.1 + clicks * 0.15 + replies * 0.35 + formSubmits * 0.5);

  // icp fit
  const icp = profile?.icp ?? {};
  const industries: string[] = Array.isArray(icp.industries) ? icp.industries : [];
  const sizes: string[] = Array.isArray(icp.sizes) ? icp.sizes : [];
  const geos: string[] = Array.isArray(icp.geographies) ? icp.geographies : [];
  const industryMatch =
    industries.length === 0
      ? true
      : industries.some((i) => i.toLowerCase() === (lead.industry ?? "").toLowerCase());
  const sizeMatch = sizes.length === 0 ? true : sizes.includes(lead.size ?? "");
  const geoMatch =
    geos.length === 0
      ? true
      : geos.some((g) => g.toLowerCase() === (lead.country ?? "").toLowerCase());
  const icpScore =
    (industries.length ? (industryMatch ? 1 : 0) : 0.6) * 0.4 +
    (sizes.length ? (sizeMatch ? 1 : 0) : 0.6) * 0.4 +
    (geos.length ? (geoMatch ? 1 : 0) : 0.6) * 0.2;

  // recency
  const lastTouch = lead.last_touch_at
    ? new Date(lead.last_touch_at)
    : sorted[0]
      ? new Date(sorted[0].occurred_at)
      : new Date(lead.created_at);
  const daysSinceTouch = daysBetween(lastTouch, now);
  const recency = Math.exp(-daysSinceTouch / 14);

  // stage
  const stage = STAGE_VALUE[lead.stage] ?? 0;

  // negatives
  const negatives: { key: string; label: string; points: number }[] = [];
  if (lead.unsubscribed) negatives.push({ key: "unsubscribed", label: "Unsubscribed", points: -25 });
  if (lead.bounced) negatives.push({ key: "bounced", label: "Email bounced", points: -25 });
  if (daysSinceTouch > 30 && lead.stage !== "won" && lead.stage !== "lost")
    negatives.push({ key: "silence30", label: "Silent for over 30 days", points: -8 });
  if (outbound >= 3 && replies === 0)
    negatives.push({ key: "no_reply_3", label: "No reply after 3+ outbound", points: -6 });
  if (sorted.some((e) => e.kind === "reply" && e.payload?.competitor))
    negatives.push({ key: "competitor", label: "Competitor mentioned in reply", points: -4 });

  const negTotal = Math.max(-25, negatives.reduce((s, n) => s + n.points, 0));

  return {
    intent,
    engagement,
    icp: Math.min(1, icpScore),
    recency,
    stage,
    negatives: negTotal,
    negativeReasons: negatives,
    counts: {
      events: events.length,
      pageViews,
      opens,
      clicks,
      replies,
      outbound,
      daysSinceTouch: Math.round(daysSinceTouch),
    },
    icpDetail: { industry: industryMatch, size: sizeMatch, geography: geoMatch },
  };
}
