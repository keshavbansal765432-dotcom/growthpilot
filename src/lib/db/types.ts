export type Stage = "new" | "contacted" | "replied" | "qualified" | "demo" | "won" | "lost";
export type Channel = "bluesky" | "linkedin" | "gmail" | "email" | "instagram" | "x" | "ad";
export type Confidence = "high" | "medium" | "low";

export interface Lead {
  id: string;
  workspace_id: string;
  name: string;
  email: string;
  company: string | null;
  industry: string | null;
  size: string | null;
  country: string | null;
  source: string | null;
  stage: Stage;
  segment: string | null;
  notes: string | null;
  unsubscribed: boolean;
  bounced: boolean;
  last_touch_at: string | null;
  created_at: string;
}

export interface LeadEvent {
  id: string;
  workspace_id: string;
  lead_id: string;
  kind: string;
  payload: Record<string, any>;
  occurred_at: string;
  created_at: string;
}

export interface ScoreFactor {
  key: string;
  label: string;
  points: number;
  feature: number;
  weight: number;
  gap_points: number;
  evidence: { id: string; summary: string; at: string }[];
  detail: string;
}

export interface LeadScore {
  lead_id: string;
  workspace_id: string;
  score: number;
  confidence: Confidence;
  model_version: string;
  factors: ScoreFactor[];
  computed_at: string;
}

export interface BusinessProfile {
  workspace_id: string;
  name: string;
  what_they_do: string | null;
  industry: string | null;
  size_bucket: string | null;
  products: string[];
  goal: string | null;
  channels: string[];
  competitor: string | null;
  icp: Record<string, any>;
  complete: boolean;
}

export interface Diagnostic {
  id: string;
  workspace_id: string;
  detector: string;
  severity: number;
  title: string;
  evidence: Record<string, any>;
  impact_paise: number | string;
  run_at: string;
}

export interface PlanAction {
  type: "send_sequence" | "publish_content" | "generate_content" | "capture_leads" | "manual";
  payload: Record<string, any>;
}

export interface PlanStep {
  id: string;
  title: string;
  why: string;
  evidence_refs: string[];
  impact_paise: number;
  effort: "S" | "M" | "L";
  kpi: string;
  channel: string | null;
  owner: string;
  action: PlanAction;
  horizon: "w1" | "w2" | "w3" | "w4" | "w5" | "w6" | "w7" | "w8" | "w9" | "w10" | "w11" | "w12";
}

export interface GrowthPlan {
  id: string;
  workspace_id: string;
  version: number;
  status: string;
  steps: PlanStep[];
  changes: PlanChange[];
  generated_by: string;
  parent_version: number | null;
  created_at: string;
}

export interface PlanChange {
  step_id: string;
  change: "added" | "removed" | "modified";
  reason: string;
  title: string;
}
