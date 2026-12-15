import type { Stage } from "@/lib/db/types";

export const MODEL_VERSION = "v1.0";

export const WEIGHTS = {
  intent: 0.28,
  engagement: 0.22,
  icp: 0.18,
  recency: 0.14,
  stage: 0.18,
} as const;

export type PositiveKey = keyof typeof WEIGHTS;

export const FACTOR_LABELS: Record<PositiveKey, string> = {
  intent: "Intent signals",
  engagement: "Engagement",
  icp: "ICP fit",
  recency: "Recency",
  stage: "Funnel stage",
};

export const NEGATIVE_CAP = 25;

export const STAGE_VALUE: Record<Stage, number> = {
  new: 0,
  contacted: 0.15,
  replied: 0.45,
  qualified: 0.7,
  demo: 0.85,
  won: 1,
  lost: 0,
};

export const INTENT_WEIGHTS: Record<string, number> = {
  "/pricing": 0.4,
  "/demo": 0.4,
  "/case-study": 0.2,
  "/": 0.05,
};

export const SIZE_BUCKETS = ["solo", "1-10", "11-50", "51-200", "201-500", "500+"] as const;

export const DEFAULT_WEIGHTS = { ...WEIGHTS };
