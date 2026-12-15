import { one, query } from "@/lib/db/client";
import type {
  BusinessProfile,
  Confidence,
  Lead,
  LeadEvent,
  LeadScore,
  ScoreFactor,
} from "@/lib/db/types";
import { computeFeatures, type Features } from "./features";
import { explainScore, type Explanation } from "./explain";
import {
  FACTOR_LABELS,
  MODEL_VERSION,
  WEIGHTS,
  DEFAULT_WEIGHTS,
  type PositiveKey,
} from "./constants";

export interface ComputedScore {
  score: number;
  confidence: Confidence;
  factors: ScoreFactor[];
  features: Features;
  explanation: Explanation;
}

function evidenceFor(key: PositiveKey, events: LeadEvent[]) {
  const relevant: LeadEvent[] =
    key === "intent"
      ? events.filter((e) => e.kind === "page_view")
      : key === "engagement"
        ? events.filter((e) => ["email_open", "email_click", "reply", "form"].includes(e.kind))
        : key === "recency"
          ? events.slice(0, 1)
          : [];
  return relevant.slice(0, 5).map((e) => ({
    id: e.id,
    summary:
      e.kind === "page_view"
        ? `Viewed ${e.payload?.path ?? "/"}`
        : e.kind === "reply"
          ? `Replied${e.payload?.excerpt ? `: “${String(e.payload.excerpt).slice(0, 60)}”` : ""}`
          : e.kind === "email_open"
            ? "Opened email"
            : e.kind === "email_click"
              ? "Clicked a link"
              : e.kind === "form"
                ? "Submitted a form"
                : e.kind === "email_sent"
                  ? "Email sent"
                  : e.kind,
    at: e.occurred_at,
  }));
}

function detailFor(key: PositiveKey, f: Features, lead: Lead): string {
  switch (key) {
    case "intent":
      return f.counts.pageViews === 0
        ? "No tracked page views yet"
        : `${f.counts.pageViews} tracked page view${f.counts.pageViews === 1 ? "" : "s"} (pricing, demo, case studies weigh most)`;
    case "engagement":
      return `${f.counts.opens} opens · ${f.counts.clicks} clicks · ${f.counts.replies} replies · ${f.counts.outbound} sends`;
    case "icp":
      return `Industry ${f.icpDetail.industry ? "match" : "miss"} · size ${f.icpDetail.size ? "match" : "miss"} · geography ${f.icpDetail.geography ? "match" : "miss"}`;
    case "recency":
      return `Last touch ${f.counts.daysSinceTouch} day${f.counts.daysSinceTouch === 1 ? "" : "s"} ago`;
    case "stage":
      return `Stage: ${lead.stage.replace(/_/g, " ")}`;
  }
}

export function buildScore(
  lead: Lead,
  events: LeadEvent[],
  profile: BusinessProfile | null,
  weightOverrides?: Partial<Record<PositiveKey, number>>,
  now = new Date(),
): ComputedScore {
  const features = computeFeatures(lead, events, profile, now);
  const weights = { ...DEFAULT_WEIGHTS, ...(weightOverrides ?? {}) };

  const factors: ScoreFactor[] = (Object.keys(WEIGHTS) as PositiveKey[]).map((key) => {
    const w = weights[key] ?? WEIGHTS[key];
    const feature = features[key];
    const points = Math.round(100 * w * feature);
    const gap = Math.round(100 * w * (1 - feature));
    return {
      key,
      label: FACTOR_LABELS[key],
      points,
      feature: Number(feature.toFixed(3)),
      weight: w,
      gap_points: gap,
      evidence: evidenceFor(key, events),
      detail: detailFor(key, features, lead),
    };
  });

  if (features.negatives < 0) {
    factors.push({
      key: "negatives",
      label: "Negative signals",
      points: features.negatives,
      feature: 0,
      weight: 0,
      gap_points: 0,
      evidence: [],
      detail: features.negativeReasons.map((n) => n.label).join(" · ") || "None",
    });
  }

  const raw = factors.reduce((s, f) => s + f.points, 0);
  const score = Math.max(0, Math.min(100, raw));

  let confidence: Confidence =
    features.counts.events >= 8 ? "high" : features.counts.events >= 4 ? "medium" : "low";
  if (!profile?.complete && confidence === "high") confidence = "medium";
  if (features.counts.events === 0) confidence = "low";

  return {
    score,
    confidence,
    factors,
    features,
    explanation: explainScore(lead, features, score, confidence),
  };
}

export async function getScore(leadId: string): Promise<LeadScore | null> {
  const row = await one<LeadScore>("SELECT * FROM lead_scores WHERE lead_id = $1", [leadId]);
  return row;
}

export async function getExplanation(leadId: string, workspaceId: string) {
  const lead = await one<Lead>("SELECT * FROM leads WHERE id = $1 AND workspace_id = $2", [
    leadId,
    workspaceId,
  ]);
  if (!lead) return null;
  const events = await query<LeadEvent>(
    "SELECT * FROM lead_events WHERE lead_id = $1 ORDER BY occurred_at DESC",
    [leadId],
  );
  const profile = await one<BusinessProfile>("SELECT * FROM business_profiles WHERE workspace_id = $1", [
    workspaceId,
  ]);
  return { lead, events, profile, computed: buildScore(lead, events, profile) };
}

export async function rescoreWorkspace(workspaceId: string): Promise<number> {
  const leads = await query<Lead>("SELECT * FROM leads WHERE workspace_id = $1", [workspaceId]);
  const events = await query<LeadEvent>(
    "SELECT * FROM lead_events WHERE workspace_id = $1 ORDER BY occurred_at DESC",
    [workspaceId],
  );
  const profile = await one<BusinessProfile>(
    "SELECT * FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );
  const settings = await one<{ weights: Record<string, number> }>(
    "SELECT weights FROM settings WHERE workspace_id = $1",
    [workspaceId],
  );
  const byLead = new Map<string, LeadEvent[]>();
  for (const e of events) {
    const arr = byLead.get(e.lead_id) ?? [];
    arr.push(e);
    byLead.set(e.lead_id, arr);
  }

  for (const lead of leads) {
    const computed = buildScore(lead, byLead.get(lead.id) ?? [], profile, settings?.weights ?? {});
    await query(
      `INSERT INTO lead_scores (lead_id, workspace_id, score, confidence, model_version, factors, computed_at)
       VALUES ($1,$2,$3,$4,$5,$6, now())
       ON CONFLICT (lead_id) DO UPDATE SET score=$3, confidence=$4, model_version=$5, factors=$6, computed_at=now()`,
      [
        lead.id,
        workspaceId,
        computed.score,
        computed.confidence,
        MODEL_VERSION,
        computed.factors,
      ],
    );
  }
  return leads.length;
}
