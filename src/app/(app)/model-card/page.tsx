import { BookOpen, Calculator, Gauge, ShieldCheck } from "lucide-react";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/common/ui";
import { MODEL_VERSION, WEIGHTS, INTENT_WEIGHTS, STAGE_VALUE, NEGATIVE_CAP } from "@/lib/scoring/constants";

export const dynamic = "force-dynamic";

export default function ModelCardPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Model card"
        title="How a lead score is computed"
        description="A transparent additive model. The number is deterministic; the AI writes the explanation, never the score."
        actions={<Badge tone="brand">model {MODEL_VERSION}</Badge>}
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Calculator size={14} className="text-brand-300" /> The formula
            </span>
          </SectionTitle>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-ink-900/70 p-4 text-[11px] leading-relaxed text-slate-300">
{`contrib[i] = round(100 × weight[i] × feature[i])
score      = clamp(0, 100, Σ contrib + negatives)`}
          </pre>
          <p className="mt-2 text-[11px] text-slate-500">
            Because contributions are additive, the waterfall on every lead sums exactly to the score. Negatives are
            capped at {NEGATIVE_CAP} points.
          </p>
        </Card>

        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Gauge size={14} className="text-brand-300" /> Weights (model {MODEL_VERSION})
            </span>
          </SectionTitle>
          <div className="space-y-2">
            {Object.entries(WEIGHTS).map(([k, v]) => (
              <div key={k} className="flex items-center gap-3">
                <span className="w-24 text-xs capitalize text-slate-400">{k}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-mint-400" style={{ width: `${v * 100}%` }} />
                </div>
                <span className="w-10 text-right font-mono text-xs text-slate-300">{Math.round(v * 100)}%</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">Weights are editable in Settings and normalised to 100%.</p>
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle>Feature definitions</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Intent", "Weighted page views in the last 30 days. " + Object.entries(INTENT_WEIGHTS).map(([p, w]) => `${p} = ${w}`).join(", ")],
            ["Engagement", "Opens ×0.10, clicks ×0.15, replies ×0.35, form submits ×0.5 (capped at 1)."],
            ["ICP fit", "Industry 40% + company size 40% + geography 20%, measured against the business profile."],
            ["Recency", "exp(-days since last touch / 14). Doubles the penalty of a week of silence."],
            ["Funnel stage", Object.entries(STAGE_VALUE).map(([s, v]) => `${s} ${v}`).join(" · ")],
            ["Negatives", "Unsubscribed −25, bounced −25, silent 30d −8, no reply after 3 sends −6, competitor mentioned −4. Cap −25."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-xs font-medium text-slate-200">{t}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{d}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <ShieldCheck size={14} className="text-mint-400" /> Confidence
            </span>
          </SectionTitle>
          <ul className="space-y-1.5 text-[11px] text-slate-400">
            <li>· <span className="text-slate-200">High</span>: 8+ events and a complete business profile.</li>
            <li>· <span className="text-slate-200">Medium</span>: 4–7 events, or an incomplete profile.</li>
            <li>· <span className="text-slate-200">Low</span>: fewer than 4 events tracked.</li>
          </ul>
          <p className="mt-3 text-[11px] text-slate-500">
            Confidence is shown next to the score so a 82 built on three visits is never mistaken for an 82 built on
            nine signals.
          </p>
        </Card>

        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <BookOpen size={14} className="text-brand-300" /> What this model is not
            </span>
          </SectionTitle>
          <ul className="space-y-1.5 text-[11px] text-slate-400">
            <li>· Not an LLM-generated score. The model is arithmetic.</li>
            <li>· Not trained on your data. It is a transparent heuristic baseline (v1).</li>
            <li>· Not a revenue guarantee. Diagnostics translate scores into an expected ₹ range.</li>
            <li>· Not hidden. The weights and negatives above are exactly what runs in production.</li>
          </ul>
          <div className="mt-3 rounded-xl border border-brand-500/25 bg-brand-500/[0.06] p-3 text-[11px] text-slate-300">
            The LLM&apos;s only job is to explain this arithmetic and to draft the plan, copy, and messages around it.
          </div>
        </Card>
      </div>
    </div>
  );
}
