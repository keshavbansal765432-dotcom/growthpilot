import { one, query } from "../src/lib/db/client";
import { getActivePlan } from "../src/lib/plan/generate";
import { revisePlan, getReports } from "../src/lib/plan/revise";
import { executePlanStep } from "../src/lib/actions/execute";
import { id } from "../src/lib/utils/ids";
import type { GrowthPlan } from "../src/lib/db/types";

async function main() {
  const ws = await one<{ id: string }>("SELECT id FROM workspaces LIMIT 1");
  if (!ws) throw new Error("no workspace");
  const plan = await getActivePlan(ws.id);
  if (!plan) throw new Error("no plan");
  console.log(`\n=== v${plan.version} · ${plan.steps.length} steps ===`);
  for (const s of plan.steps) console.log(`  [${s.id}] ${s.action.type} — ${s.title.slice(0, 54)}`);

  const contentStep = plan.steps.find((s) => s.action.type === "generate_content");
  if (contentStep) {
    console.log(`\n>> executing ${contentStep.id} (${contentStep.action.type})...`);
    const res = await executePlanStep(ws.id, plan, contentStep.id);
    console.log("   " + (res.ok ? "OK" : "FAIL") + ": " + res.summary);
  }

  const seqStep = plan.steps.find((s) => s.action.type === "send_sequence");
  if (seqStep) {
    console.log(`\n>> reporting ${seqStep.id}: 6 sent, 0 replies, 0 meetings`);
    await query(
      `INSERT INTO plan_step_reports (id, workspace_id, plan_id, step_id, done, actuals, notes)
       VALUES ($1,$2,$3,$4,false,$5,$6)`,
      [
        id("report"),
        ws.id,
        plan.id,
        seqStep.id,
        { sent: 6, replies: 0, meetings: 0 },
        "Cold email got silence — the message needs proof.",
      ],
    );
  }

  console.log(`\n>> revising plan...`);
  const { plan: v2, changes } = await revisePlan(ws.id);
  console.log(`   → v${v2.version} with ${v2.steps.length} steps, ${changes.length} changes`);
  for (const c of changes) console.log(`     • ${c.change.toUpperCase()} ${c.step_id}: ${c.reason}`);

  const plans = await query<GrowthPlan>("SELECT * FROM growth_plans WHERE workspace_id=$1 ORDER BY version ASC", [ws.id]);
  console.log(`\n=== version history (${plans.length}) ===`);
  for (const p of plans) console.log(`  v${p.version} · ${p.steps.length} steps · ${p.generated_by} · parent v${p.parent_version ?? "—"}`);

  const reports = await getReports(ws.id, v2.id);
  console.log(`\nreports on v${v2.version}: ${reports.length}`);

  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
