import { execute, one, query } from "@/lib/db/client";
import { id } from "@/lib/utils/ids";
import {
  detectCadenceGap,
  detectChannelDeadWeight,
  detectConcentrationRisk,
  detectContentPipelineGap,
  detectHighIntentNeglect,
  detectSingleTouchLeak,
  detectStageBottleneck,
  type Finding,
} from "./detectors";

const DETECTORS = [
  detectSingleTouchLeak,
  detectHighIntentNeglect,
  detectStageBottleneck,
  detectChannelDeadWeight,
  detectContentPipelineGap,
  detectConcentrationRisk,
  detectCadenceGap,
];

export async function runDiagnostics(workspaceId: string) {
  const s = await one<{ avg_deal_paise: string }>(
    "SELECT avg_deal_paise FROM settings WHERE workspace_id = $1",
    [workspaceId],
  );
  const ctx = { workspaceId, avgDealPaise: Number(s?.avg_deal_paise ?? 4500000) };

  const findings: Finding[] = [];
  for (const detector of DETECTORS) {
    try {
      const f = await detector(ctx);
      if (f) findings.push(f);
    } catch (e) {
      console.error("detector failed", e);
    }
  }

  await execute("DELETE FROM diagnostics WHERE workspace_id = $1", [workspaceId]);
  for (const f of findings) {
    await execute(
      `INSERT INTO diagnostics (id, workspace_id, detector, severity, title, evidence, impact_paise, run_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7, now())`,
      [id("diag"), workspaceId, f.detector, f.severity, f.title, f.evidence, f.impact_paise],
    );
  }
  return getFindings(workspaceId);
}

export async function getFindings(workspaceId: string) {
  return query<{
    id: string;
    detector: string;
    severity: number;
    title: string;
    evidence: Record<string, any>;
    impact_paise: string;
    run_at: string;
  }>("SELECT * FROM diagnostics WHERE workspace_id = $1 ORDER BY severity DESC, impact_paise DESC", [
    workspaceId,
  ]);
}
