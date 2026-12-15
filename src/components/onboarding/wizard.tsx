"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Loader2, Rocket, Sparkles, Target } from "lucide-react";
import { completeOnboarding } from "@/app/onboarding/actions";
import { cn } from "@/lib/utils/cn";

const INDUSTRIES = [
  "SaaS / Software",
  "D2C / Ecommerce",
  "Agency / Consulting",
  "Local services",
  "Fintech",
  "Healthcare",
  "Education",
  "Manufacturing",
];
const SIZES = ["solo", "1-10", "11-50", "51-200", "201-500", "500+"];
const GOALS = ["Generate more qualified leads", "Increase revenue", "Build brand awareness", "Reactivate cold leads"];
const CHANNELS = ["LinkedIn", "Instagram", "Email", "WhatsApp", "Bluesky", "X", "Google Ads"];

const STEPS = ["Business", "Industry", "Size", "Offer", "Goal", "Channels", "Ideal customer"];

export function OnboardingWizard({ defaultName, email }: { defaultName: string; email: string }) {
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: defaultName || "",
    what: "",
    industry: "",
    size: "",
    products: "",
    goal: "",
    channels: [] as string[],
    competitor: "",
    titles: "",
  });

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const canNext = () => {
    switch (step) {
      case 0:
        return form.name.trim().length > 0 && form.what.trim().length > 2;
      case 1:
        return form.industry.length > 0;
      case 2:
        return form.size.length > 0;
      case 3:
        return true;
      case 4:
        return form.goal.length > 0;
      case 5:
        return form.channels.length > 0;
      default:
        return true;
    }
  };

  const finish = () =>
    start(async () => {
      setError(null);
      const res = await completeOnboarding({
        name: form.name,
        what: form.what,
        industry: form.industry,
        size: form.size,
        products: form.products,
        goal: form.goal,
        channels: form.channels,
        competitor: form.competitor,
        titles: form.titles,
      });
      if (res && res.ok === false) setError(res.error);
    });

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-mint-500 text-ink-950 shadow-glow">
          <Rocket size={20} strokeWidth={2.4} />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">GrowthPilot setup</p>
          <p className="text-[11px] text-slate-500">{email} · 2 minutes, then your plan generates itself</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <div className="hidden lg:block">
          <div className="card p-4">
            <ol className="space-y-2.5">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-2.5 text-xs">
                  <span
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px]",
                      i < step
                        ? "border-mint-400/40 bg-mint-400/15 text-mint-400"
                        : i === step
                          ? "border-brand-500/50 bg-brand-500/15 text-brand-200"
                          : "border-white/10 text-slate-500",
                    )}
                  >
                    {i < step ? <Check size={11} /> : i + 1}
                  </span>
                  <span className={i === step ? "text-slate-100" : "text-slate-500"}>{s}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-3 rounded-xl border border-brand-500/20 bg-brand-500/[0.06] p-3 text-[11px] leading-relaxed text-slate-400">
            <Sparkles size={13} className="mb-1 text-brand-300" />
            We use this to derive your brand voice, ICP, baseline diagnostics, and first growth plan.
            <span className="mt-1 block text-slate-500">You can change everything later.</span>
          </div>
        </div>

        <div className="card">
          <div className="border-b border-white/[0.07] px-5 py-3">
            <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Step {step + 1} of {STEPS.length}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-mint-400 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="min-h-[320px] p-6">
            {step === 0 && (
              <div className="space-y-4">
                <Header icon={<Building2 size={16} />} title="What is your business?" sub="The name and one line on what you do." />
                <div>
                  <label className="label">Business name</label>
                  <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Kettle Coffee" />
                </div>
                <div>
                  <label className="label">What do you do, in one line?</label>
                  <textarea
                    className="input min-h-[90px]"
                    value={form.what}
                    onChange={(e) => set("what", e.target.value)}
                    placeholder="We roast small-batch coffee and ship it to offices across India."
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <ChoiceStep title="Which industry?" sub="This sets your ICP baseline and content tone.">
                <div className="grid grid-cols-2 gap-2">
                  {INDUSTRIES.map((i) => (
                    <Choice key={i} active={form.industry === i} onClick={() => set("industry", i)}>
                      {i}
                    </Choice>
                  ))}
                </div>
              </ChoiceStep>
            )}

            {step === 2 && (
              <ChoiceStep title="How big is the team?" sub="Solo businesses get a shorter, do-it-yourself plan. Larger teams get assignment and delegation steps.">
                <div className="grid grid-cols-3 gap-2">
                  {SIZES.map((s) => (
                    <Choice key={s} active={form.size === s} onClick={() => set("size", s)}>
                      {s}
                    </Choice>
                  ))}
                </div>
              </ChoiceStep>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <Header icon={<Sparkles size={16} />} title="What do you sell?" sub="Comma separated. Used to generate content and offers." />
                <div>
                  <label className="label">Products / offers</label>
                  <textarea
                    className="input min-h-[90px]"
                    value={form.products}
                    onChange={(e) => set("products", e.target.value)}
                    placeholder="Single-origin beans, office subscription, coffee catering"
                  />
                </div>
                <div>
                  <label className="label">Main competitor (optional)</label>
                  <input className="input" value={form.competitor} onChange={(e) => set("competitor", e.target.value)} placeholder="e.g. Blue Tokai" />
                </div>
              </div>
            )}

            {step === 4 && (
              <ChoiceStep title="What is the primary goal right now?" sub="The plan prioritises steps toward this.">
                <div className="space-y-2">
                  {GOALS.map((g) => (
                    <Choice key={g} active={form.goal === g} onClick={() => set("goal", g)} wide>
                      {g}
                    </Choice>
                  ))}
                </div>
              </ChoiceStep>
            )}

            {step === 5 && (
              <ChoiceStep title="Where do you already show up?" sub="We connect the real ones next. Pick everything that matters.">
                <div className="grid grid-cols-2 gap-2">
                  {CHANNELS.map((c) => (
                    <Choice
                      key={c}
                      active={form.channels.includes(c)}
                      onClick={() =>
                        set(
                          "channels",
                          form.channels.includes(c) ? form.channels.filter((x) => x !== c) : [...form.channels, c],
                        )
                      }
                    >
                      {c}
                    </Choice>
                  ))}
                </div>
              </ChoiceStep>
            )}

            {step === 6 && (
              <div className="space-y-4">
                <Header icon={<Target size={16} />} title="Who is your ideal customer?" sub="Titles help us write outreach that lands." />
                <div>
                  <label className="label">Target titles</label>
                  <input
                    className="input"
                    value={form.titles}
                    onChange={(e) => set("titles", e.target.value)}
                    placeholder="e.g. Office manager, HR lead, founder"
                  />
                </div>
                <div className="rounded-xl border border-mint-400/25 bg-mint-400/[0.06] p-3 text-[11px] leading-relaxed text-slate-400">
                  <p className="font-medium text-mint-300">On finish we will:</p>
                  <ul className="mt-1 space-y-0.5">
                    <li>· derive your brand voice and ICP</li>
                    <li>· seed a realistic pipeline so the dashboard is not empty</li>
                    <li>· run deterministic diagnostics</li>
                    <li>· generate your first cited growth plan</li>
                  </ul>
                </div>
                {error && <p className="text-xs text-coral-400">{error}</p>}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || pending}
              className="btn-ghost btn-sm"
            >
              <ArrowLeft size={14} /> Back
            </button>
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep((s) => s + 1)} disabled={!canNext()} className="btn-primary btn-sm">
                Continue <ArrowRight size={14} />
              </button>
            ) : (
              <button onClick={finish} disabled={pending} className="btn-primary btn-sm">
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Rocket size={14} />}
                {pending ? "Generating your plan…" : "Generate my growth plan"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-brand-300">
        {icon}
        <h2 className="text-base font-semibold text-white">{title}</h2>
      </div>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

function ChoiceStep({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <Header icon={<Sparkles size={16} />} title={title} sub={sub} />
      {children}
    </div>
  );
}

function Choice({
  active,
  onClick,
  children,
  wide,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-xl border px-3 py-2.5 text-left text-xs transition",
        wide && "w-full",
        active
          ? "border-brand-500/50 bg-brand-500/15 text-white ring-1 ring-inset ring-brand-500/30"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        {children}
        {active && <Check size={13} className="text-mint-400" />}
      </span>
    </button>
  );
}
