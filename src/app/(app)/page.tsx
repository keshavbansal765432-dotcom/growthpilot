import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  CalendarClock,
  Flame,
  Mail,
  Send,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { getDashboardMetrics } from "@/lib/analytics/metrics";
import { getFindings } from "@/lib/diagnostics/run";
import { getActivePlan } from "@/lib/plan/generate";
import { getAllReports, latestReports } from "@/lib/plan/revise";
import { recentActivity, upcomingPosts, getDigest } from "@/lib/queries";
import { inr, pct, ago } from "@/lib/utils/format";
import { Badge, Card, Kpi, PageHeader, Progress, SectionTitle } from "@/components/common/ui";
import { FunnelChart } from "@/components/charts/charts";

export const dynamic = "force-dynamic";

const SEV: Record<number, { tone: "coral" | "amber" | "brand" | "slate"; label: string }> = {
  5: { tone: "coral", label: "Critical" },
  4: { tone: "amber", label: "High" },
  3: { tone: "brand", label: "Medium" },
  2: { tone: "slate", label: "Low" },
  1: { tone: "slate", label: "Low" },
};

export default async function DashboardPage() {
  const ctx = await requireWorkspace();
  const [metrics, findings, plan, activity, posts, digest, reports] = await Promise.all([
    getDashboardMetrics(ctx.workspaceId),
    getFindings(ctx.workspaceId),
    getActivePlan(ctx.workspaceId),
    recentActivity(ctx.workspaceId, 6),
    upcomingPosts(ctx.workspaceId, 4),
    getDigest(ctx.workspaceId),
    getActivePlan(ctx.workspaceId).then(async (p) => (p ? latestReports(await getAllReports(ctx.workspaceId)) : new Map())),
  ]);

  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()),
  );
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const doneSteps = plan?.steps?.filter((s) => reports.get(s.id)?.done).length ?? 0;
  const stepCount = plan?.steps?.length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${greeting}, ${ctx.user.name?.split(" ")[0] ?? "there"}`}
        title="Your growth autopilot, in one loop"
        description="Scores explain themselves. The plan cites your data. Publishing is real. And when reality disagrees, the plan revises."
        actions={
          <>
            <Link href="/growth" className="btn-ghost">
              <BellRing size={15} /> {findings.length} findings
            </Link>
            <Link href="/growth/plan" className="btn-primary">
              <Zap size={15} /> Run today&apos;s growth
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Pipeline value"
          value={inr(metrics.pipelinePaise, { compact: true })}
          sub={`${metrics.hotLeads} hot leads · avg deal ${inr(metrics.avgDealPaise, { compact: true })}`}
          tone="mint"
          href="/analytics"
        />
        <Kpi
          label="Hot leads going cold"
          value={metrics.staleHot}
          sub={`${metrics.hotLeads} leads above score 70`}
          tone={metrics.staleHot > 0 ? "coral" : "mint"}
          href="/leads?stage=all"
        />
        <Kpi
          label="Replies · 30 days"
          value={metrics.replies30}
          sub={`${metrics.meetings30} meetings booked`}
          tone="brand"
          href="/analytics"
        />
        <Kpi
          label="Single-touch leak"
          value={pct(metrics.singleTouchShare)}
          sub={`${metrics.postsPublished30} posts published in 30d`}
          tone={metrics.singleTouchShare > 0.6 ? "amber" : "mint"}
          href="/growth"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                  <TrendingUp size={18} />
                </span>
                <div>
                  <p className="mono">Growth score</p>
                  <p className="text-sm text-slate-400">Composite of four explainable drivers</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-4xl font-semibold tracking-tight text-white">{metrics.growthScore}</span>
              <span className="text-sm text-slate-500"> / 100</span>
            </div>
          </div>
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
            {metrics.growthFactors.map((f) => (
              <div key={f.key} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{f.label}</span>
                  <span className="font-medium text-slate-200">
                    {f.points}
                    <span className="text-slate-600">/{f.max}</span>
                  </span>
                </div>
                <div className="mt-2">
                  <Progress value={f.points} max={f.max} tone={f.points >= f.max * 0.75 ? "mint" : "brand"} />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">{f.detail}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="p-5">
            <SectionTitle
              action={
                <Link href="/leads" className="text-[11px] text-brand-300 hover:underline">
                  View leads
                </Link>
              }
            >
              Funnel
            </SectionTitle>
            <FunnelChart data={metrics.funnel} />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="p-5">
            <SectionTitle
              action={
                <Link href="/growth" className="text-[11px] text-brand-300 hover:underline">
                  All findings
                </Link>
              }
            >
              What the data is telling you
            </SectionTitle>
            <div className="space-y-2.5">
              {findings.slice(0, 3).map((f) => {
                const sev = SEV[f.severity] ?? SEV[2];
                return (
                  <Link
                    key={f.id}
                    href="/growth"
                    className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 transition hover:border-white/15 hover:bg-white/[0.04]"
                  >
                    <span className="mt-0.5">
                      <Badge tone={sev.tone}>{sev.label}</Badge>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-slate-200">{f.title}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-500">
                        Estimated upside {inr(Number(f.impact_paise), { compact: true })} · detector: {f.detector}
                      </span>
                    </span>
                    <ArrowUpRight size={15} className="mt-0.5 shrink-0 text-slate-500" />
                  </Link>
                );
              })}
              {findings.length === 0 && (
                <p className="rounded-xl border border-mint-400/20 bg-mint-400/5 p-3 text-xs text-mint-400">
                  No findings right now. Re-diagnose after your next batch of activity.
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-5">
            <SectionTitle
              action={
                <Link href="/growth/plan" className="text-[11px] text-brand-300 hover:underline">
                  Open plan
                </Link>
              }
            >
              Plan v{plan?.version ?? 1}
            </SectionTitle>
            <div className="mb-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {doneSteps} of {stepCount} steps reported
                </span>
                <span>{stepCount ? Math.round((doneSteps / stepCount) * 100) : 0}%</span>
              </div>
              <div className="mt-2">
                <Progress value={doneSteps} max={Math.max(1, stepCount)} tone="mint" />
              </div>
            </div>
            <ul className="space-y-2">
              {(plan?.steps ?? []).slice(0, 3).map((s) => (
                <li key={s.id} className="flex items-start gap-2 text-xs text-slate-300">
                  <Sparkles size={13} className="mt-0.5 shrink-0 text-mint-400" />
                  <span className="line-clamp-2">{s.title}</span>
                </li>
              ))}
            </ul>
            <Link href="/growth/plan" className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-xs font-medium text-brand-200 transition hover:bg-brand-500/20">
              Report actuals → revise plan
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card>
          <div className="p-5">
            <SectionTitle>Autopilot activity</SectionTitle>
            <div className="space-y-3">
              {activity.length === 0 && <p className="text-xs text-slate-500">No actions yet. Run a plan step to start.</p>}
              {activity.map((a) => (
                <div key={a.id} className="flex items-start gap-2.5">
                  <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-slate-400">
                    {a.action.includes("post") ? <Send size={12} /> : a.action.includes("plan") ? <Zap size={12} /> : <Sparkles size={12} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs text-slate-300">{a.action.replace(/[._]/g, " ")}</p>
                    <p className="text-[10px] text-slate-500">
                      {a.actor} · {ago(a.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-5">
            <SectionTitle
              action={
                <Link href="/calendar" className="text-[11px] text-brand-300 hover:underline">
                  Calendar
                </Link>
              }
            >
              Queue
            </SectionTitle>
            <div className="space-y-2.5">
              {posts.map((p) => (
                <div key={p.id} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium capitalize text-slate-300">{p.channel}</span>
                    <Badge tone={p.status === "published" ? "mint" : p.status === "awaiting_approval" ? "amber" : "slate"}>
                      {p.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{p.body}</p>
                </div>
              ))}
              {posts.length === 0 && (
                <Link href="/content" className="text-xs text-brand-300 hover:underline">
                  Generate your first post →
                </Link>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <div className="p-5">
            <SectionTitle>Weekly digest</SectionTitle>
            {digest ? (
              <div className="text-xs leading-relaxed text-slate-400">
                <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Week of {digest.week_of}</p>
                <div className="space-y-1.5">
                  {digest.body_md
                    .split("\n")
                    .filter((l) => l.trim() && !l.startsWith("#"))
                    .slice(0, 5)
                    .map((l, i) => (
                      <p key={i} dangerouslySetInnerHTML={{ __html: l.replace(/\*\*(.+?)\*\*/g, "<strong class='text-slate-200'>$1</strong>") }} />
                    ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No digest yet.</p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-white/[0.03] p-2 text-center">
                <p className="text-lg font-semibold text-white">{metrics.meetings30}</p>
                <p className="text-[10px] text-slate-500">meetings 30d</p>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-2 text-center">
                <p className="text-lg font-semibold text-white">{metrics.postsLast14}</p>
                <p className="text-[10px] text-slate-500">posts 14d</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
