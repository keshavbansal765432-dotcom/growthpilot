import type { Confidence, Lead, Stage } from "@/lib/db/types";
import type { Features } from "./features";
import { FACTOR_LABELS, WEIGHTS, type PositiveKey } from "./constants";

export interface Explanation {
  headline: string;
  why_not_higher: string;
  next_best_action: string;
  segment_note: string;
}

const STAGE_COPY: Record<Stage, string> = {
  new: "new lead",
  contacted: "contacted",
  replied: "has replied",
  qualified: "qualified",
  demo: "demo booked",
  won: "customer",
  lost: "closed lost",
};

export function explainScore(
  lead: Lead,
  features: Features,
  score: number,
  confidence: Confidence,
): Explanation {
  const f = features;
  const drivers: string[] = [];
  if (f.intent >= 0.6) drivers.push("repeated pricing and case-study visits");
  if (f.engagement >= 0.5) drivers.push("strong email engagement");
  if (f.icp >= 0.9) drivers.push("tight ICP fit");
  if (f.counts.replies > 0) drivers.push(`${f.counts.replies} repl${f.counts.replies === 1 ? "y" : "ies"}`);

  const band = score >= 70 ? "High intent" : score >= 45 ? "Warm" : score >= 25 ? "Nurture" : "Cold";
  const headline =
    drivers.length > 0
      ? `${band} — ${drivers.slice(0, 2).join(" and ")}. ${lead.name.split(" ")[0]} is ${STAGE_COPY[lead.stage]}.`
      : `${band} — ${lead.name.split(" ")[0]} is ${STAGE_COPY[lead.stage]} with limited buying signals so far.`;

  const gaps = (Object.keys(WEIGHTS) as PositiveKey[])
    .map((k) => ({ k, gap: (1 - f[k]) * WEIGHTS[k] * 100 }))
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 2);

  const gapCopy: string[] = gaps.map(({ k, gap }) => {
    const label = FACTOR_LABELS[k].toLowerCase();
    if (k === "recency") return `a fresher touch could add up to ${Math.round(gap)} pts`;
    if (k === "intent") return `more high-intent page visits (+${Math.round(gap)} pts)`;
    if (k === "engagement") return `replies and link clicks (+${Math.round(gap)} pts)`;
    if (k === "icp") return `a closer industry/size fit (+${Math.round(gap)} pts)`;
    return `moving further down the funnel (+${Math.round(gap)} pts)`;
  });
  if (f.negatives < 0) gapCopy.push(`clearing the ${Math.abs(f.negatives)}-pt penalty`);

  const why_not_higher =
    gapCopy.length > 0
      ? `Score would rise with ${gapCopy.join(" · ")}.`
      : "Nothing major is holding this lead back.";

  let action: string;
  if (lead.unsubscribed) action = "Suppressed — do not contact. Keep for analytics only.";
  else if (lead.bounced) action = "Email bounced — verify the address via LinkedIn before retrying.";
  else if (lead.stage === "won") action = "Upsell motion: send the expansion one-pager and refer-a-friend ask.";
  else if (lead.stage === "demo") action = "Confirm the demo, send the ROI one-pager, prep a tailored agenda.";
  else if (lead.stage === "qualified") action = "Offer two calendar slots and a relevant case study.";
  else if (lead.stage === "replied") action = "Reply within 2 hours with proof and a single clear next step.";
  else if (score >= 60) action = "Send the 3-step follow-up sequence today — this lead is hot and waiting.";
  else if (score >= 35) action = "Nurture with one proof-based content touch; re-score in 7 days.";
  else action = "Low priority — keep in nurture, do not burn sales time yet.";
  if (f.counts.daysSinceTouch > 14 && !lead.unsubscribed && score >= 45)
    action = `Untouched for ${f.counts.daysSinceTouch} days. ${action}`;

  const segment_note =
    f.icp >= 0.9
      ? "Perfect-fit segment: prioritise this profile in outbound."
      : f.icp >= 0.6
        ? "Partial ICP fit — qualify size and industry before investing heavily."
        : "Outside core ICP — use for volume experiments, not tailored effort.";

  return { headline, why_not_higher, next_best_action: action, segment_note };
}
