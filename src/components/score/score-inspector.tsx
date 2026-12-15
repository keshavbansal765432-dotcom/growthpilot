"use client";

import { useState } from "react";
import { ChevronDown, Info, Sparkles, Target } from "lucide-react";
import type { ScoreFactor } from "@/lib/db/types";
import { Badge, Progress } from "@/components/common/ui";
import { cn } from "@/lib/utils/cn";

export interface ExplanationView {
  headline: string;
  why_not_higher: string;
  next_best_action: string;
  segment_note: string;
}

export function ScoreInspector({
  score,
  confidence,
  modelVersion,
  factors,
  explanation,
}: {
  score: number;
  confidence: string;
  modelVersion: string;
  factors: ScoreFactor[];
  explanation: ExplanationView;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const positives = factors.filter((f) => f.key !== "negatives");
  const negatives = factors.find((f) => f.key === "negatives");
  const sum = factors.reduce((s, f) => s + f.points, 0);
  const tone = score >= 70 ? "mint" : score >= 45 ? "amber" : "slate";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={cn(
              "relative grid h-24 w-24 place-items-center rounded-2xl border",
              score >= 70
                ? "border-mint-400/30 bg-mint-400/10"
                : score >= 45
                  ? "border-amberish-400/30 bg-amberish-400/10"
                  : "border-white/10 bg-white/[0.04]",
            )}
          >
            <div className="text-center">
              <p className="text-3xl font-semibold leading-none text-white">{score}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">score</p>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Badge tone={tone as any}>
                {score >= 70 ? "High intent" : score >= 45 ? "Warm" : score >= 25 ? "Nurture" : "Cold"}
              </Badge>
              <Badge tone={confidence === "high" ? "mint" : confidence === "medium" ? "brand" : "slate"}>
                {confidence} confidence
              </Badge>
              <Badge tone="slate">model {modelVersion}</Badge>
            </div>
            <p className="mt-2 max-w-xl text-sm text-slate-300">{explanation.headline}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Deterministic additive model — every factor below sums to {score}. The LLM never invents the number.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-right">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Contributions sum</p>
          <p className="font-mono text-sm text-slate-200">
            {sum} <span className="text-slate-600">/ {score}</span>
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        {positives.map((f) => {
          const isOpen = open === f.key;
          return (
            <div key={f.key} className="rounded-xl border border-white/[0.07] bg-white/[0.02]">
              <button
                onClick={() => setOpen(isOpen ? null : f.key)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
              >
                <span className="w-32 shrink-0 text-xs text-slate-300">{f.label}</span>
                <span className="hidden flex-1 sm:block">
                  <Progress value={f.points} max={100} tone={f.points > 0 ? "brand" : "brand"} />
                </span>
                <span className="w-10 shrink-0 text-right font-mono text-xs text-slate-200">
                  +{f.points}
                </span>
                <span className="hidden w-24 shrink-0 text-right text-[10px] text-slate-500 md:block">
                  w {Math.round(f.weight * 100)}% · f {f.feature.toFixed(2)}
                </span>
                <ChevronDown
                  size={14}
                  className={cn("shrink-0 text-slate-500 transition", isOpen && "rotate-180")}
                />
              </button>
              {isOpen && (
                <div className="animate-fade-up border-t border-white/[0.06] px-3 py-2.5">
                  <p className="text-xs text-slate-400">{f.detail}</p>
                  {f.evidence.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {f.evidence.map((e) => (
                        <li key={e.id} className="flex items-center gap-2 text-[11px] text-slate-500">
                          <span className="h-1 w-1 rounded-full bg-brand-400" />
                          <span className="text-slate-300">{e.summary}</span>
                          <span className="ml-auto text-slate-600">
                            {new Date(e.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-600">Derived from the business profile, not events.</p>
                  )}
                  {f.gap_points > 0 && (
                    <p className="mt-2 text-[11px] text-amberish-400">
                      +{f.gap_points} pts available if this factor improves.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {negatives && (
          <div className="rounded-xl border border-coral-500/20 bg-coral-500/[0.06]">
            <button
              onClick={() => setOpen(open === "negatives" ? null : "negatives")}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
            >
              <span className="w-32 shrink-0 text-xs text-coral-300">{negatives.label}</span>
              <span className="hidden flex-1 sm:block">
                <Progress value={Math.abs(negatives.points)} max={100} tone="mint" />
              </span>
              <span className="w-10 shrink-0 text-right font-mono text-xs text-coral-300">{negatives.points}</span>
              <span className="hidden w-24 shrink-0 text-right text-[10px] text-slate-500 md:block">penalty</span>
              <ChevronDown
                size={14}
                className={cn("shrink-0 text-slate-500 transition", open === "negatives" && "rotate-180")}
              />
            </button>
            {open === "negatives" && (
              <div className="border-t border-coral-500/10 px-3 py-2.5">
                <p className="text-xs text-slate-400">{negatives.detail}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
            <Info size={11} /> Why not higher
          </p>
          <p className="mt-1 text-xs text-slate-300">{explanation.why_not_higher}</p>
        </div>
        <div className="rounded-xl border border-brand-500/25 bg-brand-500/[0.07] p-3">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-brand-300">
            <Target size={11} /> Next best action
          </p>
          <p className="mt-1 text-xs text-slate-200">{explanation.next_best_action}</p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
            <Sparkles size={11} /> Segment read
          </p>
          <p className="mt-1 text-xs text-slate-300">{explanation.segment_note}</p>
        </div>
      </div>
    </div>
  );
}
