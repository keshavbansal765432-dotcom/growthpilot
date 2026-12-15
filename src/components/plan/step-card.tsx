"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  PlayCircle,
  Send,
  Sparkles,
  Target,
} from "lucide-react";
import type { PlanStep } from "@/lib/db/types";
import { Badge, Progress } from "@/components/common/ui";
import { inr } from "@/lib/utils/format";
import { runStepAction, reportStepAction } from "@/app/(app)/growth/actions";

const ACTION_LABEL: Record<string, string> = {
  send_sequence: "Send sequence",
  generate_content: "Generate content",
  publish_content: "Publish content",
  capture_leads: "Capture leads",
  manual: "Manual",
};

const HORIZON: Record<string, string> = {
  w1: "Week 1",
  w2: "Week 2",
  w3: "Week 3",
  w4: "Week 4",
  w5: "Week 5",
  w6: "Week 6",
  w8: "Week 8",
  w12: "Week 12",
};

export function StepCard({
  step,
  report,
  findingTitles,
}: {
  step: PlanStep;
  report: { done: boolean; actuals: any; notes: string | null } | null;
  findingTitles: Record<string, string>;
}) {
  const [showReport, setShowReport] = useState(false);
  const [pending, start] = useTransition();
  const [runResult, setRunResult] = useState<{ ok: boolean; summary: string; links?: { label: string; href: string }[] } | null>(null);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const router = useRouter();

  const run = () =>
    start(async () => {
      const res = await runStepAction(step.id);
      setRunResult(res);
      router.refresh();
    });

  const submitReport = (formData: FormData) =>
    start(async () => {
      const res = await reportStepAction({
        stepId: step.id,
        done: formData.get("done") === "on",
        sent: Number(formData.get("sent") ?? 0),
        replies: Number(formData.get("replies") ?? 0),
        meetings: Number(formData.get("meetings") ?? 0),
        notes: String(formData.get("notes") ?? ""),
      });
      setReportMsg(res.message);
      setShowReport(false);
      router.refresh();
    });

  return (
    <div className="card card-hover">
      <div className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{HORIZON[step.horizon] ?? step.horizon}</Badge>
              <Badge tone="slate">{ACTION_LABEL[step.action.type] ?? step.action.type}</Badge>
              <Badge tone={step.effort === "S" ? "mint" : step.effort === "M" ? "amber" : "coral"}>
                effort {step.effort}
              </Badge>
              {step.channel && <Badge tone="violet">{step.channel}</Badge>}
              {report?.done && (
                <Badge tone="mint">
                  <Check size={10} /> done
                </Badge>
              )}
            </div>
            <h3 className="mt-2 text-sm font-medium text-white">{step.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{step.why}</p>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {step.evidence_refs.map((ref) => (
                <Link
                  key={ref}
                  href={`/growth#${ref}`}
                  className="pill border-brand-500/25 bg-brand-500/[0.08] text-brand-300 hover:bg-brand-500/15"
                >
                  <ExternalLink size={9} /> {findingTitles[ref] ?? "evidence"}
                </Link>
              ))}
              {step.evidence_refs.length === 0 && (
                <span className="pill border-white/10 bg-white/[0.04] text-slate-500">baseline step</span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
              <span>
                <span className="text-slate-600">Expected:</span>{" "}
                <span className="text-mint-400">{inr(step.impact_paise, { compact: true })}</span>
              </span>
              <span>
                <span className="text-slate-600">KPI:</span> {step.kpi}
              </span>
              <span>
                <span className="text-slate-600">Owner:</span> {step.owner}
              </span>
            </div>

            {report && (
              <div className="mt-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 text-[11px] text-slate-400">
                <span className="text-slate-500">Reported:</span>{" "}
                {report.done ? "done" : "in progress"} · {Number(report.actuals?.sent ?? 0)} sent ·{" "}
                {Number(report.actuals?.replies ?? 0)} replies · {Number(report.actuals?.meetings ?? 0)} meetings
                {report.notes ? ` · “${report.notes}”` : ""}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            {step.action.type !== "manual" && (
              <button onClick={run} disabled={pending} className="btn-primary btn-sm">
                {pending ? <Loader2 size={14} className="animate-spin" /> : <PlayCircle size={14} />}
                Run
              </button>
            )}
            <button onClick={() => setShowReport((v) => !v)} className="btn-ghost btn-sm">
              <Target size={14} /> Report
              <ChevronDown size={12} className={showReport ? "rotate-180" : ""} />
            </button>
          </div>
        </div>

        {runResult && (
          <div
            className={`mt-3 rounded-xl border p-3 text-[11px] ${
              runResult.ok
                ? "border-mint-400/25 bg-mint-400/[0.06] text-mint-300"
                : "border-coral-500/25 bg-coral-500/[0.06] text-coral-300"
            }`}
          >
            <div className="flex items-start gap-2">
              <Sparkles size={12} className="mt-0.5 shrink-0" />
              <div>
                <p>{runResult.summary}</p>
                {runResult.links && (
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {runResult.links.map((l) => (
                      <Link key={l.href} href={l.href} className="text-brand-300 underline-offset-2 hover:underline">
                        {l.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showReport && (
          <form action={submitReport} className="mt-3 animate-fade-up rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <p className="mb-2 text-[11px] text-slate-400">
              What actually happened? This is what makes the next plan adapt.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <label className="label">Sent</label>
                <input name="sent" type="number" min={0} defaultValue={Number(report?.actuals?.sent ?? 0)} className="input" />
              </div>
              <div>
                <label className="label">Replies</label>
                <input name="replies" type="number" min={0} defaultValue={Number(report?.actuals?.replies ?? 0)} className="input" />
              </div>
              <div>
                <label className="label">Meetings</label>
                <input name="meetings" type="number" min={0} defaultValue={Number(report?.actuals?.meetings ?? 0)} className="input" />
              </div>
            </div>
            <div className="mt-2">
              <label className="label">Notes</label>
              <input name="notes" defaultValue={report?.notes ?? ""} placeholder="e.g. replies came from the case study, not the cold email" className="input" />
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
              <input name="done" type="checkbox" defaultChecked={report?.done ?? false} className="h-3.5 w-3.5 rounded border-white/20 bg-transparent" />
              Mark this step as done
            </label>
            <div className="mt-3 flex items-center gap-2">
              <button disabled={pending} className="btn-primary btn-sm">
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                Save report
              </button>
              {reportMsg && <span className="text-[10px] text-mint-400">{reportMsg}</span>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
