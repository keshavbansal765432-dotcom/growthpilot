import { query } from "@/lib/db/client";
import { id } from "@/lib/utils/ids";

export async function logAudit(opts: {
  workspaceId: string;
  actor?: "user" | "agent" | "system";
  action: string;
  target?: string;
  meta?: Record<string, any>;
}) {
  await query(
    "INSERT INTO audit_logs (id, workspace_id, actor, action, target, meta) VALUES ($1,$2,$3,$4,$5,$6)",
    [id("audit"), opts.workspaceId, opts.actor ?? "agent", opts.action, opts.target ?? null, opts.meta ?? {}],
  );
}

export async function startRun(opts: {
  workspaceId: string;
  kind: string;
  input?: Record<string, any>;
}) {
  const runId = id("run");
  await query(
    "INSERT INTO action_runs (id, workspace_id, kind, status, input) VALUES ($1,$2,$3,'running',$4)",
    [runId, opts.workspaceId, opts.kind, opts.input ?? {}],
  );
  return runId;
}

export async function finishRun(
  runId: string,
  status: "success" | "failed" | "partial",
  output: Record<string, any>,
  undoable = true,
) {
  await query("UPDATE action_runs SET status=$2, output=$3, undoable=$4 WHERE id=$1", [
    runId,
    status,
    output,
    undoable,
  ]);
}
