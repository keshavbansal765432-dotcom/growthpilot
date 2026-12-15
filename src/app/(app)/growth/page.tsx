import Link from "next/link";
import { AlertTriangle, ArrowUpRight, RefreshCw, Sparkles, Target } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { getFindings } from "@/lib/diagnostics/run";
import { inr, titleCase } from "@/lib/utils/format";
import { fmtDateTime } from "@/lib/utils/dates";
import { Badge, Card, EmptyState, Kpi, PageHeader } from "@/components/common/ui";
import { RediagnoseButton } from "@/components/plan/growth-buttons";

export const dynamic = "force-dynamic";

const SEV: Record<number, { tone: "coral" | "amber" | "brand" | "slate"; label: string }> = {
  5: { tone: "coral", label: "Critical" },
  4: { tone: "amber", label: "High" },
  3: { tone: "brand", label: "Medium" },
  2: { tone: "slate", label: "Low" },
  1: { tone: "slate", label: "Low" },
};

export default async function DiagnosticsPage() {
  const ctx = await requireWorkspace();
  const findings = await getFindings(ctx.workspaceId);
  const upside = findings.reduce((s, f) => s + Number(f.impact_paise), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Growth diagnostics"
        title="What your data is telling you"
        description="Rule-based detectors over your real pipeline. Every finding cites the metric and threshold that triggered it — no generic advice."
        actions={
          <>
            <RediagnoseButton />
            <Link href="/growth/plan" className="btn-primary btn-sm">
              <Target size={14} /> Growth plan
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Open findings" value={findings.length} tone="amber" sub="Sorted by severity and upside" />
        <Kpi label="Estimated upside" value={inr(upside, { compact: true })} tone="mint" sub="If the leaks are fixed" />
        <Kpi
          label="Detectors running"
          value={7}
          tone="brand"
          sub="Follow-up, coverage, funnel, channels, content, concentration, cadence"
        />
      </div>

      <div className="space-y-3">
        {findings.map((f) => {
          const sev = SEV[f.severity] ?? SEV[2];
          const e = f.evidence ?? {};
          const refs: string[] = Array.isArray(e.sample_ids) ? e.sample_ids : [];
          return (
            <Card key={f.id} id={f.id} className="card-pad card-hover scroll-mt-24">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={sev.tone}>
                      <AlertTriangle size={10} /> {sev.label}
                    </Badge>
                    <Badge tone="slate">{titleCase(f.detector)}</Badge>
                    <span className="text-[10px] text-slate-500">run {fmtDateTime(f.run_at)}</span>
                  </div>
                  <h3 className="mt-2 text-base font-medium text-white">{f.title}</h3>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-400">
                    {Object.entries(e)
                      .filter(([k]) => !["sample_ids", "leads"].includes(k))
                      .slice(0, 5)
                      .map(([k, v]) => (
                        <span key={k}>
                          <span className="text-slate-500">{k.replace(/_/g, " ")}:</span>{" "}
                          <span className="font-mono text-slate-300">
                            {typeof v === "number" ? (v < 1 && v > 0 ? `${Math.round(v * 100)}%` : v) : String(v)}
                          </span>
                        </span>
                      ))}
                  </div>
                  {Array.isArray(e.leads) && e.leads.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {e.leads.slice(0, 5).map((l: any, i: number) => (
                        <span key={i} className="pill border-white/10 bg-white/[0.04] text-slate-400">
                          {l.name} · {l.score} · {l.days}d
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className="mono">Upside</p>
                  <p className="text-lg font-semibold text-mint-400">
                    {inr(Number(f.impact_paise), { compact: true })}
                  </p>
                  {refs.length > 0 && (
                    <Link
                      href={`/leads/${refs[0]}`}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline"
                    >
                      Inspect evidence <ArrowUpRight size={11} />
                    </Link>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {findings.length === 0 && (
          <Card>
            <EmptyState
              icon={<Sparkles size={22} />}
              title="No findings right now"
              description="Run diagnostics again after new lead activity, sends, or posts."
              action={<RediagnoseButton />}
            />
          </Card>
        )}
      </div>

      <Card className="card-pad">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
            <RefreshCw size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-200">Diagnostics are deterministic, not generated prose.</p>
            <p className="text-[11px] text-slate-500">
              The AI writes the plan around these facts. It cannot invent a finding.
            </p>
          </div>
          <Link href="/growth/plan" className="btn-ghost btn-sm">
            Turn findings into a plan
          </Link>
        </div>
      </Card>
    </div>
  );
}
