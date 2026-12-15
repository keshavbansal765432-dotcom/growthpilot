import { one, query } from "@/lib/db/client";
import type { BusinessProfile, GrowthPlan } from "@/lib/db/types";
import { runDiagnostics } from "@/lib/diagnostics/run";
import { buildStepSpecs, getActivePlan, getFindingsRows, savePlan, specsToSteps } from "./generate";
import { diffSteps } from "./diff";

export interface StepReport {
  step_id: string;
  done: boolean;
  actuals: Record<string, any>;
  notes: string | null;
}

export async function getReports(workspaceId: string, planId: string): Promise<StepReport[]> {
  return query<StepReport>(
    `SELECT step_id, done, actuals, notes FROM plan_step_reports
     WHERE workspace_id = $1 AND plan_id = $2 ORDER BY reported_at DESC`,
    [workspaceId, planId],
  );
}

/** Latest report per step across every plan version — used for display so
 *  evidence the user reported stays visible after a re-plan. */
export async function getAllReports(workspaceId: string): Promise<StepReport[]> {
  return query<StepReport>(
    `SELECT step_id, done, actuals, notes FROM plan_step_reports
     WHERE workspace_id = $1 ORDER BY reported_at DESC`,
    [workspaceId],
  );
}

export function latestReports(reports: StepReport[]): Map<string, StepReport> {
  const map = new Map<string, StepReport>();
  for (const r of reports) if (!map.has(r.step_id)) map.set(r.step_id, r);
  return map;
}

function applyReports(specs: ReturnType<typeof buildStepSpecs>, reports: Map<string, StepReport>) {
  const reasons: Record<string, string> = {};
  const out = [...specs];

  for (const spec of specs) {
    const stepId = `step_${spec.key}`;
    const report = reports.get(stepId);
    if (!report) continue;

    if (report.done) {
      const idx = out.findIndex((s) => s.key === spec.key);
      if (idx >= 0) out.splice(idx, 1);
      reasons[stepId] = "Completed — you reported this step as done.";
      continue;
    }

    const sent = Number(report.actuals?.sent ?? 0);
    const replies = Number(report.actuals?.replies ?? 0);
    const meetings = Number(report.actuals?.meetings ?? 0);

    if (spec.action.type === "send_sequence" && sent > 0 && replies === 0 && meetings === 0) {
      spec.title = "Switch the follow-up from cold email to proof-led content";
      spec.why = `${sent} emails sent, 0 replies reported. The channel is not the problem — the message is. Lead with a case study instead.`;
      spec.action = { type: "generate_content", payload: { angle: "proof-led follow-up", audience: "stalled" } };
      spec.channel = "linkedin";
      spec.kpi = "Replies from proof-led outreach";
      reasons[stepId] = `${sent} sends → 0 replies reported. Switched to proof-led content.`;
    } else if (meetings > 0) {
      spec.why = `${meetings} meeting${meetings === 1 ? "" : "s"} booked from this step. Double down on the same angle.`;
      reasons[stepId] = `${meetings} meetings reported — kept and reinforced.`;
    } else if (report.notes) {
      spec.why = `${spec.why} You noted: “${report.notes.slice(0, 120)}”`;
      reasons[stepId] = "Revised using your reported notes.";
    }
  }

  return { specs: out, reasons };
}

export async function revisePlan(workspaceId: string): Promise<{
  plan: GrowthPlan;
  changes: GrowthPlan["changes"];
  previous: GrowthPlan;
}> {
  const previous = await getActivePlan(workspaceId);
  if (!previous) throw new Error("No active plan to revise");

  const reports = latestReports(await getReports(workspaceId, previous.id));
  await runDiagnostics(workspaceId);
  const findings = await getFindingsRows(workspaceId);
  const profile = await one<BusinessProfile>(
    "SELECT * FROM business_profiles WHERE workspace_id = $1",
    [workspaceId],
  );

  const baseSpecs = buildStepSpecs(findings, profile);
  const { specs, reasons } = applyReports(baseSpecs, reports);
  const steps = specsToSteps(specs);

  // reasons for steps that disappeared because their detector no longer fires
  for (const old of previous.steps) {
    if (!steps.some((s) => s.id === old.id) && !reasons[old.id]) {
      reasons[old.id] =
        "Closed — the underlying metric is no longer below threshold, or this step was superseded.";
    }
  }

  const changes = diffSteps(previous.steps, steps, reasons);
  const plan = await savePlan({
    workspaceId,
    steps,
    changes,
    generatedBy: "re-plan",
    parentVersion: previous.version,
  });
  return { plan: { ...plan, changes }, changes, previous };
}
