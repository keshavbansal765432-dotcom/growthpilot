import type { PlanChange, PlanStep } from "@/lib/db/types";

const FIELDS: (keyof PlanStep)[] = ["title", "why", "impact_paise", "effort", "kpi", "channel", "horizon"];

export function diffSteps(
  oldSteps: PlanStep[],
  newSteps: PlanStep[],
  reasons: Record<string, string> = {},
): PlanChange[] {
  const changes: PlanChange[] = [];
  const oldById = new Map(oldSteps.map((s) => [s.id, s]));
  const newById = new Map(newSteps.map((s) => [s.id, s]));

  for (const s of newSteps) {
    const prev = oldById.get(s.id);
    if (!prev) {
      changes.push({
        step_id: s.id,
        change: "added",
        title: s.title,
        reason: reasons[s.id] ?? "New finding in the latest diagnostics.",
      });
      continue;
    }
    const changed = FIELDS.some((f) => JSON.stringify(prev[f]) !== JSON.stringify(s[f]));
    if (changed) {
      changes.push({
        step_id: s.id,
        change: "modified",
        title: s.title,
        reason: reasons[s.id] ?? "Updated from the latest data.",
      });
    }
  }

  for (const s of oldSteps) {
    if (!newById.has(s.id)) {
      changes.push({
        step_id: s.id,
        change: "removed",
        title: s.title,
        reason: reasons[s.id] ?? "No longer supported by the data.",
      });
    }
  }

  return changes;
}
