import { notFound } from "next/navigation";
import { CheckCircle2, Rocket, Sparkles } from "lucide-react";
import { getWorkspaceBySlug } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function CapturePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ws = await getWorkspaceBySlug(slug);
  if (!ws) notFound();

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-12">
      <div className="mb-5 flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-mint-500 text-ink-950">
          <Rocket size={18} strokeWidth={2.4} />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">{ws.name}</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Powered by GrowthPilot</p>
        </div>
      </div>

      <div className="card p-6">
        {sp.ok ? (
          <div className="py-10 text-center">
            <CheckCircle2 size={36} className="mx-auto text-mint-400" />
            <h1 className="mt-3 text-lg font-semibold text-white">You are in the pipeline</h1>
            <p className="mt-1 text-xs text-slate-500">
              This lead was written to the workspace and scored immediately. Content-sourced, tracked end to end.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-semibold tracking-tight text-white">Tell us about your business</h1>
            <p className="mt-1 text-xs text-slate-500">
              Every submission is scored against the same explainable model used in the dashboard.
            </p>
            <form action="/api/leads/capture" method="post" className="mt-5 space-y-3">
              <input type="hidden" name="slug" value={slug} />
              <div>
                <label className="label">Your name</label>
                <input name="name" required className="input" placeholder="Meera Iyer" />
              </div>
              <div>
                <label className="label">Work email</label>
                <input name="email" type="email" required className="input" placeholder="meera@company.com" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Company</label>
                  <input name="company" className="input" placeholder="Northwind Labs" />
                </div>
                <div>
                  <label className="label">Industry</label>
                  <input name="industry" className="input" placeholder="SaaS" />
                </div>
              </div>
              <div>
                <label className="label">What do you want to fix?</label>
                <textarea name="message" className="input min-h-[80px]" placeholder="We lose warm leads after the first email…" />
              </div>
              <button className="btn-primary w-full">
                <Sparkles size={14} /> Request a growth plan
              </button>
              <p className="text-center text-[10px] text-slate-600">
                Source tagged as <span className="text-slate-400">content</span> for attribution.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
