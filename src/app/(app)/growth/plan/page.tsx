import Link from "next/link";
import { ArrowLeftRight, FileClock, Sparkles, Target } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { getActivePlan } from "@/lib/plan/generate";
import { getAllReports, latestReports } from "@/lib/plan/revise";
import { getFindings } from "@/lib/diagnostics/run";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { StepCard } from "@/components/plan/step-card";
import { RevisePlanButton } from "@/components/plan/growth-buttons";
import { inr } from "@/lib/utils/format";
import { fmtDateTime } from "@/lib/utils/dates";

export const dynamic = "force-dynamic";

const ORDER = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11", "w12"];

export default async function PlanPage() {
  const ctx = await requireWorkspace();
  const plan = await getActivePlan(ctx.workspaceId);
  const findings = await getFindings(ctx.workspaceId);
  const titles: Record<string, string> = {};
  for (const f of findings) titles[f.id] = f.title.length > 48 ? `${f.title.slice(0, 48)}…` : f.title;

  if (!plan) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Growth plan" title="No plan yet" />
        <Card>
          <EmptyState
            icon={<Target size={22} />}
            title="Finish onboarding to generate your first plan"
            description="The plan is built from diagnostics over your real pipeline."
            action={
              <Link href="/onboarding" className="btn-primary btn-sm">
                Open onboarding
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  const reports = latestReports(await getAllReports(ctx.workspaceId));
  const upside = (plan.steps ?? []).reduce((s, step) => s + Number(step.impact_paise ?? 0), 0);
  const done = (plan.steps ?? []).filter((s) => reports.get(s.id)?.done).length;

  const grouped = new Map<string, typeof plan.steps>();
  for (const step of plan.steps ?? []) {
    const arr = grouped.get(step.horizon) ?? [];
    arr.push(step);
    grouped.set(step.horizon, arr);
  }
  const horizons = [...grouped.keys()].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Growth plan · adaptive"
        title={
          <span className="flex items-center gap-2">
            Plan v{plan.version}
            <Badge tone="mint">
              <Sparkles size={10} /> cited by your data
            </Badge>
          </span>
        }
        description="Every step names the metric that triggered it. Run it, report what actually happened, and the next version changes its mind."
        actions={
          <>
            <Link href="/growth/plan/history" className="btn-ghost btn-sm">
              <FileClock size={14} /> History & diffs
            </Link>
            <RevisePlanButton version={plan.version} />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="card-pad">
          <p className="mono">Steps</p>
          <p className="kpi mt-1">{plan.steps.length}</p>
        </Card>
        <Card className="card-pad">
          <p className="mono">Reported done</p>
          <p className="kpi mt-1">
            {done}
            <span className="text-sm text-slate-500">/{plan.steps.length}</span>
          </p>
        </Card>
        <Card className="card-pad">
          <p className="mono">Expected upside</p>
          <p className="kpi mt-1 text-mint-400">{inr(upside, { compact: true })}</p>
        </Card>
        <Card className="card-pad">
          <p className="mono">Generated</p>
          <p className="mt-1 text-sm text-slate-300">{fmtDateTime(plan.created_at)}</p>
          <p className="text-[10px] text-slate-500">by {plan.generated_by}</p>
        </Card>
      </div>

      {plan.changes && plan.changes.length > 0 && (
        <Card className="border-brand-500/25 bg-brand-500/[0.05] p-4">
          <div className="mb-2 flex items-center gap-2">
            <ArrowLeftRight size={14} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">
              What changed from v{plan.parent_version ?? plan.version - 1}
            </h2>
            <Badge tone="brand">{plan.changes.length} changes</Badge>
          </div>
          <div className="space-y-1.5">
            {plan.changes.map((c) => (
              <div key={`${c.step_id}-${c.change}`} className="flex flex-wrap items-start gap-2 text-xs">
                <Badge tone={c.change === "added" ? "mint" : c.change === "removed" ? "coral" : "amber"}>
                  {c.change}
                </Badge>
                <span className="text-slate-200">{c.title}</span>
                <span className="text-slate-500">— {c.reason}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {horizons.map((h) => (
            <div key={h}>
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {h === "w1" ? "This week" : h.replace("w", "Week ")}
                </h2>
                <span className="h-px flex-1 bg-white/[0.07]" />
              </div>
              <div className="space-y-2.5">
                {(grouped.get(h) ?? []).map((step) => (
                  <StepCard
                    key={step.id}
                    step={step}
                    report={reports.get(step.id) ?? null}
                    findingTitles={titles}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-white">How this plan was built</h2>
            <ol className="mt-3 space-y-3 text-xs text-slate-400">
              <li>
                <span className="text-slate-200">1. Deterministic diagnostics</span> found {findings.length} leaks in
                your pipeline.
              </li>
              <li>
                <span className="text-slate-200">2. Rule-based steps</span> were mapped to those findings with an
                expected impact each.
              </li>
              <li>
                <span className="text-slate-200">3. You execute & report.</span> The next revision compares actuals to
                plan and cites why it changed.
              </li>
            </ol>
            <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] text-slate-500">
              The model cannot invent a reason: each <span className="text-slate-300">why</span> is generated from the
              evidence record below it.
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold text-white">Evidence used</h2>
            <div className="mt-2 space-y-1.5">
              {findings.slice(0, 6).map((f) => (
                <Link
                  key={f.id}
                  href={`/growth#${f.id}`}
                  className="flex items-start gap-2 rounded-lg px-1.5 py-1 text-[11px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
                >
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-400" />
                  <span>{f.title}</span>
                </Link>
              ))}
              {findings.length === 0 && <p className="text-[11px] text-slate-500">No findings — baseline steps only.</p>}
            </div>
          </Card>

          <Card className="border-mint-400/20 bg-mint-400/[0.04] p-4">
            <p className="text-xs font-medium text-mint-300">The loop that makes it different</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Plan → execute → report actuals → <span className="text-slate-200">re-plan with a diff</span>. A plan that
              ignores reality is just a PDF.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href="/growth/plan/history" className="btn-ghost btn-sm">
                See version diffs
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
