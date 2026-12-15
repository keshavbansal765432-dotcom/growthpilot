import { redirect } from "next/navigation";
import { ArrowRight, Rocket, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { googleConfigured } from "@/lib/auth/google";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  const configured = googleConfigured();
  if (user) redirect("/");

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center gap-10 px-6 py-12 lg:flex-row lg:items-stretch">
      <div className="flex max-w-lg flex-col justify-center">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-mint-500 text-ink-950 shadow-glow">
            <Rocket size={20} strokeWidth={2.4} />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">GrowthPilot</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Autopilot CMO</p>
          </div>
        </div>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white lg:text-4xl">
          Tell us your business.
          <br />
          <span className="bg-gradient-to-r from-brand-300 to-mint-400 bg-clip-text text-transparent">
            We&apos;ll grow it.
          </span>
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">
          Explainable lead scoring. A growth plan cited by your own numbers. Real publishing to LinkedIn, Bluesky, and
          email. And when reality disagrees with the plan, the plan changes its mind.
        </p>
        <div className="mt-6 space-y-2.5">
          {[
            ["Scores explain themselves", "Every factor traces to a raw event — no black-box number."],
            ["A plan grounded in your data", "Each step cites the metric that triggered it."],
            ["It actually executes", "Approved actions send real email and publish real posts."],
          ].map(([t, s]) => (
            <div key={t} className="flex items-start gap-2.5 text-xs">
              <Sparkles size={13} className="mt-0.5 shrink-0 text-mint-400" />
              <span>
                <span className="font-medium text-slate-200">{t}.</span>{" "}
                <span className="text-slate-500">{s}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card w-full max-w-sm self-center p-6">
        <h2 className="text-sm font-semibold text-white">Start growing</h2>
        <p className="mt-1 text-xs text-slate-500">
          Create a private workspace, continue with Google, or explore the seeded demo.
        </p>

        <div className="mt-5 space-y-2.5">
          {configured ? (
            <a href="/api/auth/google/start" className="btn-ghost w-full">
              <ShieldCheck size={15} /> Continue with Google <ArrowRight size={14} className="ml-auto" />
            </a>
          ) : (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] text-slate-500">
              Google sign-in is available once <span className="text-slate-300">GOOGLE_CLIENT_ID</span> and{" "}
              <span className="text-slate-300">GOOGLE_CLIENT_SECRET</span> are set. You can still create a workspace
              below.
            </div>
          )}
          <form action="/api/auth/new" method="post">
            <button className="btn-ghost w-full">
              <UserPlus size={15} /> Create my workspace
            </button>
          </form>
          <form action="/api/auth/demo" method="post">
            <button className="btn-primary w-full">
              <Rocket size={15} /> Enter demo workspace
            </button>
          </form>
        </div>

        <div className="my-5 divider" />
        <p className="text-[11px] leading-relaxed text-slate-500">
          A new workspace starts with onboarding, then you add your own Gmail, Bluesky, or LinkedIn keys in Settings.
          Google sign-in keeps your workspace across devices; a fresh workspace lives in this browser.
        </p>
      </div>
    </div>
  );
}
