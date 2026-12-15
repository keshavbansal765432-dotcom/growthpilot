"use server";

import { revalidatePath } from "next/cache";
import { execute, one } from "@/lib/db/client";
import { requireWorkspace } from "@/lib/auth/require";
import { rescoreWorkspace } from "@/lib/scoring/engine";
import { logAudit } from "@/lib/actions/audit";
import { DEFAULT_WEIGHTS } from "@/lib/scoring/constants";

export async function savePublishingAction(publishing: Record<string, string>) {
  const ctx = await requireWorkspace();
  await execute("UPDATE settings SET publishing=$2, updated_at=now() WHERE workspace_id=$1", [
    ctx.workspaceId,
    publishing,
  ]);
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "settings.publishing", meta: publishing });
  revalidatePath("/settings");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function saveScoringAction(input: {
  weights: Record<string, number>;
  avgDealRupees: number;
  undoWindowMin: number;
  quietStart: number;
  quietEnd: number;
}) {
  const ctx = await requireWorkspace();
  const raw = { ...DEFAULT_WEIGHTS, ...input.weights };
  const total = Object.values(raw).reduce((s, v) => s + v, 0) || 1;
  const normalized: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) normalized[k] = Number((v / total).toFixed(4));

  await execute(
    "UPDATE settings SET weights=$2, avg_deal_paise=$3, undo_window_min=$4, quiet_hours=$5, updated_at=now() WHERE workspace_id=$1",
    [
      ctx.workspaceId,
      normalized,
      Math.max(0, Math.round(input.avgDealRupees * 100)),
      Math.max(0, Math.round(input.undoWindowMin)),
      { start: input.quietStart, end: input.quietEnd },
    ],
  );
  await rescoreWorkspace(ctx.workspaceId);
  await logAudit({ workspaceId: ctx.workspaceId, actor: "user", action: "settings.scoring", meta: normalized });
  revalidatePath("/settings");
  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true, normalized };
}

export async function updateProfileAction(input: {
  name: string;
  what: string;
  industry: string;
  size: string;
  goal: string;
}) {
  const ctx = await requireWorkspace();
  await execute(
    "UPDATE business_profiles SET name=$2, what_they_do=$3, industry=$4, size_bucket=$5, goal=$6, updated_at=now() WHERE workspace_id=$1",
    [ctx.workspaceId, input.name, input.what, input.industry, input.size, input.goal],
  );
  await execute("UPDATE workspaces SET name=$2, updated_at=now() WHERE id=$1", [ctx.workspaceId, input.name]);
  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true };
}

export async function rescoreAction() {
  const ctx = await requireWorkspace();
  const count = await rescoreWorkspace(ctx.workspaceId);
  revalidatePath("/leads");
  revalidatePath("/settings");
  return { ok: true, count };
}
