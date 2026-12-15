"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save, Sparkles } from "lucide-react";
import {
  rescoreAction,
  savePublishingAction,
  saveScoringAction,
  updateProfileAction,
} from "@/app/(app)/settings/actions";

const CHANNELS = ["bluesky", "linkedin", "gmail", "instagram"];
const POLICIES = ["auto", "approval", "off"];

export function PublishingForm({ initial }: { initial: Record<string, string> }) {
  const [values, setValues] = useState(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  return (
    <div className="space-y-3">
      {CHANNELS.map((c) => (
        <div key={c} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
          <div>
            <p className="text-sm capitalize text-slate-200">{c}</p>
            <p className="text-[10px] text-slate-500">
              {c === "instagram"
                ? "Publishing requires Meta app review — status stays honest."
                : values[c] === "auto"
                  ? "Publishes on schedule without asking."
                  : values[c] === "approval"
                    ? "Queues for one-tap approval."
                    : "Disabled — nothing will publish."}
            </p>
          </div>
          <div className="flex gap-1">
            {POLICIES.map((p) => (
              <button
                key={p}
                onClick={() => setValues((v) => ({ ...v, [c]: p }))}
                className={`rounded-lg px-2.5 py-1 text-[11px] capitalize transition ${
                  values[c] === p
                    ? p === "auto"
                      ? "bg-mint-400/15 text-mint-300 ring-1 ring-inset ring-mint-400/30"
                      : p === "approval"
                        ? "bg-amberish-400/15 text-amberish-400 ring-1 ring-inset ring-amberish-400/30"
                        : "bg-white/10 text-slate-300 ring-1 ring-inset ring-white/20"
                    : "text-slate-500 hover:bg-white/[0.05]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            await savePublishingAction(values);
            setSaved(true);
            setTimeout(() => setSaved(false), 1500);
            router.refresh();
          })
        }
        className="btn-primary btn-sm"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : saved ? <Check size={13} /> : <Save size={13} />}
        {saved ? "Saved" : "Save publishing policy"}
      </button>
    </div>
  );
}

export function ScoringForm({
  initial,
  avgDealRupees,
  undoWindowMin,
  quiet,
}: {
  initial: Record<string, number>;
  avgDealRupees: number;
  undoWindowMin: number;
  quiet: { start: number; end: number };
}) {
  const [weights, setWeights] = useState<Record<string, number>>({
    intent: Math.round((initial.intent ?? 0.28) * 100),
    engagement: Math.round((initial.engagement ?? 0.22) * 100),
    icp: Math.round((initial.icp ?? 0.18) * 100),
    recency: Math.round((initial.recency ?? 0.14) * 100),
    stage: Math.round((initial.stage ?? 0.18) * 100),
  });
  const [avgDeal, setAvgDeal] = useState(avgDealRupees);
  const [undo, setUndo] = useState(undoWindowMin);
  const [qs, setQs] = useState(quiet.start);
  const [qe, setQe] = useState(quiet.end);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const total = Object.values(weights).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-4">
      <div>
        <p className="label">Scoring weights (normalised on save)</p>
        <div className="grid gap-2 sm:grid-cols-5">
          {Object.keys(weights).map((k) => (
            <div key={k}>
              <label className="mb-1 block text-[10px] capitalize text-slate-500">{k}</label>
              <input
                type="number"
                min={0}
                max={100}
                value={weights[k]}
                onChange={(e) => setWeights((w) => ({ ...w, [k]: Number(e.target.value) }))}
                className="input"
              />
            </div>
          ))}
        </div>
        <p className={`mt-1 text-[10px] ${total === 100 ? "text-mint-400" : "text-amberish-400"}`}>
          Sum {total}% {total === 100 ? "" : "— will be normalised"}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label">Avg deal (₹)</label>
          <input type="number" value={avgDeal} onChange={(e) => setAvgDeal(Number(e.target.value))} className="input" />
        </div>
        <div>
          <label className="label">Undo window (min)</label>
          <input type="number" value={undo} onChange={(e) => setUndo(Number(e.target.value))} className="input" />
        </div>
        <div>
          <label className="label">Quiet start (IST hour)</label>
          <input type="number" min={0} max={23} value={qs} onChange={(e) => setQs(Number(e.target.value))} className="input" />
        </div>
        <div>
          <label className="label">Quiet end (IST hour)</label>
          <input type="number" min={0} max={23} value={qe} onChange={(e) => setQe(Number(e.target.value))} className="input" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              await saveScoringAction({
                weights: Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, v / 100])),
                avgDealRupees: avgDeal,
                undoWindowMin: undo,
                quietStart: qs,
                quietEnd: qe,
              });
              setMsg("Saved & all leads re-scored");
              router.refresh();
            })
          }
          className="btn-primary btn-sm"
        >
          {pending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Save & re-score
        </button>
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await rescoreAction();
              setMsg(`${res.count} leads re-scored`);
              router.refresh();
            })
          }
          className="btn-ghost btn-sm"
        >
          <Sparkles size={13} /> Re-score all
        </button>
        {msg && <span className="text-[11px] text-mint-400">{msg}</span>}
      </div>
    </div>
  );
}

export function ProfileForm({
  name,
  what,
  industry,
  size,
  goal,
}: {
  name: string;
  what: string;
  industry: string;
  size: string;
  goal: string;
}) {
  const [form, setForm] = useState({ name, what, industry, size, goal });
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Business name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Industry</label>
          <input className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
        </div>
        <div>
          <label className="label">Size</label>
          <input className="input" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} />
        </div>
        <div>
          <label className="label">Primary goal</label>
          <input className="input" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label">What you do</label>
        <textarea className="input min-h-[70px]" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} />
      </div>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            await updateProfileAction(form);
            setSaved(true);
            setTimeout(() => setSaved(false), 1500);
            router.refresh();
          })
        }
        className="btn-primary btn-sm"
      >
        {pending ? <Loader2 size={13} className="animate-spin" /> : saved ? <Check size={13} /> : <Save size={13} />}
        {saved ? "Saved" : "Save profile"}
      </button>
    </div>
  );
}
