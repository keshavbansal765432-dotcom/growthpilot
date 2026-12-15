import { one, query } from "@/lib/db/client";
import type { BusinessProfile, GrowthPlan, PlanAction, PlanStep } from "@/lib/db/types";
import { id } from "@/lib/utils/ids";

interface DiagRow {
  id: string;
  detector: string;
  severity: number;
  title: string;
  evidence: Record<string, any>;
  impact_paise: string | number;
}

export function money(p: number) {
  return `₹${Math.round(p / 100).toLocaleString("en-IN")}`;
}

function evidenceLine(d: DiagRow): string {
  const e = d.evidence ?? {};
  const pct = (v: any) => `${Math.round(Number(v) * 100)}%`;
  switch (d.detector) {
    case "single_touch_leak":
      return `${e.single} of ${e.total} leads got exactly one email and no reply (${pct(e.value)} · threshold ${pct(e.threshold)}).`;
    case "high_intent_neglect":
      return `${e.value} leads score above 70 but have not been touched in 7+ days.`;
    case "stage_bottleneck":
      return `Only ${pct(e.value)} of replied leads reach a qualified conversation (${e.replied} stalled vs ${e.advanced} advanced).`;
    case "channel_dead_weight":
      return `“${e.channel}” produced just ${e.leads} of ${e.total} leads (${pct(e.value)} · threshold ${pct(e.threshold)}).`;
    case "content_pipeline_gap":
      return `${e.published} posts published, ${e.value} leads attributed to content.`;
    case "concentration_risk":
      return `“${e.segment}” accounts for ${pct(e.value)} of all leads (${e.leads} of ${e.total} · threshold ${pct(e.threshold)}).`;
    case "cadence_gap":
      return `${e.value} posts published in the last 14 days (threshold ${e.threshold}).`;
    default:
      return d.title;
  }
}

interface StepSpec {
  key: string;
  title: string;
  why: string;
  refs: string[];
  impact: number;
  effort: "S" | "M" | "L";
  kpi: string;
  channel: string | null;
  action: PlanAction;
  horizon: PlanStep["horizon"];
}

function specFor(d: DiagRow, profile: BusinessProfile | null): StepSpec {
  const impact = Number(d.impact_paise ?? 0);
  const e = d.evidence ?? {};
  switch (d.detector) {
    case "single_touch_leak":
      return {
        key: "single_touch_followup",
        title: `Turn on a 3-step follow-up for every untouched lead`,
        why: evidenceLine(d),
        refs: [d.id],
        impact,
        effort: "S",
        kpi: "Replies per 100 leads",
        channel: "gmail",
        action: { type: "send_sequence", payload: { segment: "untouched", steps: 3 } },
        horizon: "w1",
      };
    case "high_intent_neglect":
      return {
        key: "revive_hot_leads",
        title: `Email the ${e.value} hot leads that have gone quiet`,
        why: `${evidenceLine(d)} Each is already scoring above 70.`,
        refs: [d.id],
        impact,
        effort: "S",
        kpi: "Meetings booked from revived leads",
        channel: "gmail",
        action: { type: "send_sequence", payload: { segment: "hot_stale", lead_ids: e.sample_ids ?? [] } },
        horizon: "w1",
      };
    case "stage_bottleneck":
      return {
        key: "proof_nurture",
        title: `Ship a proof-based nurture for replied-but-stalled leads`,
        why: `${evidenceLine(d)} The gap is trust, not interest — case studies close it.`,
        refs: [d.id],
        impact,
        effort: "M",
        kpi: "Replied → qualified conversion",
        channel: "linkedin",
        action: { type: "generate_content", payload: { angle: "case study", audience: "replied" } },
        horizon: "w1",
      };
    case "channel_dead_weight":
      return {
        key: "channel_reallocate",
        title: `Stop investing in “${e.channel}” and reallocate to what works`,
        why: evidenceLine(d),
        refs: [d.id],
        impact,
        effort: "S",
        kpi: "Lead share from top channel",
        channel: null,
        action: { type: "manual", payload: { drop: e.channel } },
        horizon: "w2",
      };
    case "content_pipeline_gap":
      return {
        key: "content_cta",
        title: `Add a lead-capture CTA to every post and profile`,
        why: `${evidenceLine(d)} Content is producing reach but no pipeline path.`,
        refs: [d.id],
        impact,
        effort: "S",
        kpi: "Leads attributed to content",
        channel: "bluesky",
        action: { type: "capture_leads", payload: {} },
        horizon: "w1",
      };
    case "concentration_risk":
      return {
        key: "second_segment",
        title: `Publish 3 posts aimed at a second customer segment`,
        why: `${evidenceLine(d)} One segment is carrying the business — that is fragile.`,
        refs: [d.id],
        impact,
        effort: "M",
        kpi: "Share of pipeline from non-core segment",
        channel: "linkedin",
        action: { type: "generate_content", payload: { angle: "new segment", audience: "prospects" } },
        horizon: "w2",
      };
    case "cadence_gap":
      return {
        key: "ship_cadence",
        title: `Generate and schedule 3 posts this week`,
        why: evidenceLine(d),
        refs: [d.id],
        impact,
        effort: "S",
        kpi: "Posts published per week",
        channel: "bluesky",
        action: { type: "publish_content", payload: { count: 3 } },
        horizon: "w1",
      };
    default:
      return {
        key: d.detector,
        title: d.title,
        why: evidenceLine(d),
        refs: [d.id],
        impact,
        effort: "M",
        kpi: "Re-check this metric in 7 days",
        channel: null,
        action: { type: "manual", payload: {} },
        horizon: "w2",
      };
  }
}

function baselineSteps(profile: BusinessProfile | null): StepSpec[] {
  const who = profile?.what_they_do ?? "your business";
  return [
    {
      key: "first_touch_top_leads",
      title: "Send a first touch to your 10 highest-scoring leads",
      why: `No diagnostics yet — establish a baseline. Start with the top-scored leads for ${who}.`,
      refs: [],
      impact: 0,
      effort: "S",
      kpi: "Replies in first 48h",
      channel: "gmail",
      action: { type: "send_sequence", payload: { segment: "top10", steps: 1 } },
      horizon: "w1",
    },
    {
      key: "establish_cadence",
      title: "Publish 2 posts to establish a content baseline",
      why: "Consistent publishing is the cheapest way to create attributable pipeline.",
      refs: [],
      impact: 0,
      effort: "S",
      kpi: "Posts published",
      channel: "bluesky",
      action: { type: "publish_content", payload: { count: 2 } },
      horizon: "w1",
    },
  ];
}

function reviewStep(): StepSpec {
  return {
    key: "review_and_revise",
    title: "Report what happened and re-diagnose",
    why: "A plan is only useful if it learns. Log actuals so the next version adapts to reality.",
    refs: [],
    impact: 0,
    effort: "S",
    kpi: "Plan steps reported",
    channel: null,
    action: { type: "manual", payload: {} },
    horizon: "w2",
  };
}

export function buildStepSpecs(
  findings: DiagRow[],
  profile: BusinessProfile | null,
): StepSpec[] {
  const seen = new Set<string>();
  const specs: StepSpec[] = [];
  for (const f of findings) {
    const spec = specFor(f, profile);
    if (seen.has(spec.key)) continue;
    seen.add(spec.key);
    specs.push(spec);
  }
  if (specs.length === 0) specs.push(...baselineSteps(profile));
  if (!seen.has("review_and_revise")) specs.push(reviewStep());
  return specs;
}

export function specsToSteps(specs: StepSpec[]): PlanStep[] {
  return specs.map((s) => ({
    id: `step_${s.key}`,
    title: s.title,
    why: s.why,
    evidence_refs: s.refs,
    impact_paise: s.impact,
    effort: s.effort,
    kpi: s.kpi,
    channel: s.channel,
    owner: "You",
    action: s.action,
    horizon: s.horizon,
  }));
}

export async function getFindingsRows(workspaceId: string): Promise<DiagRow[]> {
  return query<DiagRow>(
    "SELECT id, detector, severity, title, evidence, impact_paise FROM diagnostics WHERE workspace_id = $1 ORDER BY severity DESC, impact_paise DESC",
    [workspaceId],
  );
}

export async function nextVersion(workspaceId: string): Promise<number> {
  const row = await one<{ v: string }>(
    "SELECT COALESCE(max(version),0)::text AS v FROM growth_plans WHERE workspace_id = $1",
    [workspaceId],
  );
  return Number(row?.v ?? 0) + 1;
}

export async function savePlan(opts: {
  workspaceId: string;
  steps: PlanStep[];
  changes?: GrowthPlan["changes"];
  generatedBy?: string;
  parentVersion?: number | null;
  status?: string;
  version?: number;
}): Promise<GrowthPlan> {
  const version = opts.version ?? (await nextVersion(opts.workspaceId));
  const planId = id("plan");
  await query(
    `INSERT INTO growth_plans (id, workspace_id, version, status, steps, changes, generated_by, parent_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      planId,
      opts.workspaceId,
      version,
      opts.status ?? "active",
      opts.steps,
      opts.changes ?? [],
      opts.generatedBy ?? "system",
      opts.parentVersion ?? null,
    ],
  );
  return {
    id: planId,
    workspace_id: opts.workspaceId,
    version,
    status: opts.status ?? "active",
    steps: opts.steps,
    changes: opts.changes ?? [],
    generated_by: opts.generatedBy ?? "system",
    parent_version: opts.parentVersion ?? null,
    created_at: new Date().toISOString(),
  } as GrowthPlan;
}

export async function getActivePlan(workspaceId: string): Promise<GrowthPlan | null> {
  const row = await one<GrowthPlan>(
    "SELECT * FROM growth_plans WHERE workspace_id = $1 ORDER BY version DESC LIMIT 1",
    [workspaceId],
  );
  return row;
}

export async function listPlans(workspaceId: string): Promise<GrowthPlan[]> {
  return query<GrowthPlan>(
    "SELECT * FROM growth_plans WHERE workspace_id = $1 ORDER BY version DESC",
    [workspaceId],
  );
}

export async function getPlan(workspaceId: string, version: number): Promise<GrowthPlan | null> {
  return one<GrowthPlan>("SELECT * FROM growth_plans WHERE workspace_id = $1 AND version = $2", [
    workspaceId,
    version,
  ]);
}

export async function generateV1(workspaceId: string, profile: BusinessProfile | null, generatedBy = "onboarding") {
  const findings = await getFindingsRows(workspaceId);
  const specs = buildStepSpecs(findings, profile);
  const steps = specsToSteps(specs);
  return savePlan({ workspaceId, steps, generatedBy, version: 1 });
}
