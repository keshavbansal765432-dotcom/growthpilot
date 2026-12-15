import Link from "next/link";
import { ArrowLeft, ArrowLeftRight, FileClock } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { listPlans } from "@/lib/plan/generate";
import { diffSteps } from "@/lib/plan/diff";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { fmtDateTime } from "@/lib/utils/dates";
import { inr } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function PlanHistoryPage() {
  const ctx = await requireWorkspace();
  const plans = await listPlans(ctx.workspaceId);

  return (
    <div className="space-y-5">
      <Link href="/growth/plan" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
        <ArrowLeft size={14} /> Back to plan
      </Link>
      <PageHeader
        eyebrow="Plan versions"
        title="History & diffs"
        description="Each revision is stored. This is the audit trail of the plan changing its mind because reality disagreed."
      />

      {plans.length === 0 && (
        <Card>
          <EmptyState icon={<FileClock size={22} />} title="No plan versions yet" />
        </Card>
      )}

      <div className="space-y-4">
        {plans.map((plan, idx) => {
          const prev = plans[idx + 1];
          const diff = prev
            ? diffSteps(prev.steps ?? [], plan.steps ?? [])
            : (plan.changes ?? []);
          const upside = (plan.steps ?? []).reduce((s, x) => s + Number(x.impact_paise ?? 0), 0);
          return (
            <Card key={plan.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/15 text-xs font-semibold text-brand-200">
                    v{plan.version}
                  </span>
                  <div>
                    <p className="text-sm text-slate-200">
                      {plan.version === plans[0].version ? "Current plan" : `Superseded by v${plan.version + 1}`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {fmtDateTime(plan.created_at)} · {plan.generated_by}
                      {plan.parent_version ? ` · from v${plan.parent_version}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <p className="mono">Steps</p>
                    <p className="text-sm text-slate-200">{plan.steps.length}</p>
                  </div>
                  <div>
                    <p className="mono">Upside</p>
                    <p className="text-sm text-mint-400">{inr(upside, { compact: true })}</p>
                  </div>
                  <div>
                    <p className="mono">Changes</p>
                    <p className="text-sm text-slate-200">{diff.length}</p>
                  </div>
                </div>
              </div>

              {diff.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-white/[0.07] pt-3">
                  {diff.map((c, i) => (
                    <div key={`${c.step_id}-${i}`} className="flex flex-wrap items-start gap-2 text-[11px]">
                      <Badge tone={c.change === "added" ? "mint" : c.change === "removed" ? "coral" : "amber"}>
                        {c.change}
                      </Badge>
                      <span className="text-slate-300">{c.title}</span>
                      <span className="text-slate-500">— {c.reason}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 grid gap-2 border-t border-white/[0.07] pt-3 sm:grid-cols-2">
                {plan.steps.map((s) => (
                  <div key={s.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
                    <p className="text-[11px] text-slate-300">{s.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">{s.why}</p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
