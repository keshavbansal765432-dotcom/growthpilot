"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspace } from "@/lib/auth/require";
import { runDiagnostics } from "@/lib/diagnostics/run";
import { getActivePlan } from "@/lib/plan/generate";
import { revisePlan } from "@/lib/plan/revise";
import { executePlanStep } from "@/lib/actions/execute";
import { query } from "@/lib/db/client";
import { id } from "@/lib/utils/ids";
import { logAudit } from "@/lib/actions/audit";

export async function rediagnoseAction() {
  const ctx = await requireWorkspace();
  const findings = await runDiagnostics(ctx.workspaceId);
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "diagnostics.run", meta: { findings: findings.length } });
  revalidatePath("/growth");
  revalidatePath("/");
  return { ok: true, count: findings.length };
}

export async function runStepAction(stepId: string) {
  const ctx = await requireWorkspace();
  const plan = await getActivePlan(ctx.workspaceId);
  if (!plan) return { ok: false, summary: "No active plan." };
  const result = await executePlanStep(ctx.workspaceId, plan, stepId);
  revalidatePath("/growth/plan");
  revalidatePath("/calendar");
  revalidatePath("/content");
  revalidatePath("/inbox");
  revalidatePath("/activity");
  revalidatePath("/");
  return result;
}

export async function reportStepAction(input: {
  stepId: string;
  done: boolean;
  sent: number;
  replies: number;
  meetings: number;
  notes: string;
}) {
  const ctx = await requireWorkspace();
  const plan = await getActivePlan(ctx.workspaceId);
  if (!plan) return { ok: false, message: "No active plan." };
  await query(
    `INSERT INTO plan_step_reports (id, workspace_id, plan_id, step_id, done, actuals, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      id("report"),
      ctx.workspaceId,
      plan.id,
      input.stepId,
      input.done,
      { sent: input.sent, replies: input.replies, meetings: input.meetings },
      input.notes || null,
    ],
  );
  await logAudit({
    workspaceId: ctx.workspaceId,
    actor: "user",
    action: "plan.report",
    target: input.stepId,
    meta: { done: input.done, sent: input.sent, replies: input.replies, meetings: input.meetings },
  });
  revalidatePath("/growth/plan");
  revalidatePath("/");
  return { ok: true, message: "Reported. Revise the plan to see what changes." };
}

export async function revisePlanAction() {
  const ctx = await requireWorkspace();
  const { plan, changes } = await revisePlan(ctx.workspaceId);
  revalidatePath("/growth/plan");
  revalidatePath("/growth/plan/history");
  revalidatePath("/");
  return { ok: true, version: plan.version, changes: changes.length };
}
