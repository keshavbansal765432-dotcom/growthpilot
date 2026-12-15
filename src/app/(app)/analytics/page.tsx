import { ArrowDownRight, ArrowUpRight, BarChart3, TrendingUp } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import {
  getChannelAttribution,
  getContentEngagement,
  getDashboardMetrics,
  getForecast,
  getWeeklyActivity,
} from "@/lib/analytics/metrics";
import { inr, num, pct, titleCase } from "@/lib/utils/format";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/common/ui";
import { BarChart, FunnelChart } from "@/components/charts/charts";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const ctx = await requireWorkspace();
  const [metrics, channels, content, forecast, weekly] = await Promise.all([
    getDashboardMetrics(ctx.workspaceId),
    getChannelAttribution(ctx.workspaceId),
    getContentEngagement(ctx.workspaceId),
    getForecast(ctx.workspaceId),
    getWeeklyActivity(ctx.workspaceId),
  ]);

  const maxLeads = Math.max(1, ...channels.map((c) => c.leads));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Business analytics"
        title="Where growth actually comes from"
        description="Funnel, channel attribution, content engagement, and a forward forecast with a range — not just a backward chart."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Pipeline value", value: inr(metrics.pipelinePaise, { compact: true }), sub: "qualified + won" },
          { label: "Avg deal", value: inr(metrics.avgDealPaise, { compact: true }), sub: "editable in settings" },
          { label: "Reply rate · 30d", value: `${metrics.replies30}`, sub: `${metrics.meetings30} meetings` },
          { label: "Content CTR", value: pct(content.ctr, 1), sub: `${num(content.clicks)} of ${num(content.impressions)}` },
        ].map((k) => (
          <Card key={k.label} className="card-pad">
            <p className="mono">{k.label}</p>
            <p className="kpi mt-1">{k.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{k.sub}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="card-pad">
          <SectionTitle>Funnel</SectionTitle>
          <FunnelChart data={metrics.funnel} />
        </Card>

        <Card className="card-pad">
          <SectionTitle>Channel attribution</SectionTitle>
          <div className="space-y-2.5">
            {channels.map((c) => (
              <div key={c.source}>
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize text-slate-400">{c.source}</span>
                  <span className="text-slate-300">
                    {c.leads} leads{c.won ? ` · ${c.won} won` : ""}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600/70 to-brand-400/80"
                    style={{ width: `${Math.max(2, (c.leads / maxLeads) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
            Content-sourced leads are tracked separately so the &quot;content → pipeline&quot; detector can flag gaps.
          </p>
        </Card>

        <Card className="card-pad">
          <SectionTitle>Forward forecast</SectionTitle>
          <div className="rounded-xl border border-mint-400/25 bg-mint-400/[0.06] p-4">
            <p className="text-[10px] uppercase tracking-wider text-mint-300">Expected revenue · next 30d</p>
            <p className="mt-1 text-2xl font-semibold text-white">{inr(forecast.expectedRevenue, { compact: true })}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              range {inr(forecast.low, { compact: true })} – {inr(forecast.high, { compact: true })}
            </p>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
              <TrendingUp size={12} className="text-mint-400" />
              {forecast.hotLeads} hot leads → ~{forecast.expectedMeetings} meetings
            </div>
          </div>
          <div className="mt-3 space-y-1 text-[11px] text-slate-500">
            <p className="flex items-center gap-1.5">
              <ArrowUpRight size={11} className="text-mint-400" /> Confidence band widens with fewer signals.
            </p>
            <p className="flex items-center gap-1.5">
              <ArrowDownRight size={11} className="text-amberish-400" /> A plan step&apos;s expectated impact is shown in ₹, not vibes.
            </p>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="card-pad">
          <SectionTitle>Content performance</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Posts", content.posts],
              ["Impressions", num(content.impressions)],
              ["Clicks", num(content.clicks)],
              ["Likes", num(content.likes)],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl bg-white/[0.03] p-3">
                <p className="mono">{label}</p>
                <p className="mt-0.5 text-lg font-semibold text-white">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <BarChart
              data={weekly.map((w) => ({ label: w.day.trim(), value: Number(w.replies) }))}
            />
            <p className="mt-1 text-center text-[10px] text-slate-500">Replies per weekday (last 7 days)</p>
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle>Segment mix</SectionTitle>
          <div className="space-y-2">
            {channels.slice(0, 6).map((c) => (
              <div key={c.source} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2 text-xs">
                <span className="capitalize text-slate-300">{titleCase(c.source)}</span>
                <span className="text-slate-500">
                  {((c.leads / Math.max(1, metrics.totalLeads)) * 100).toFixed(0)}% of pipeline
                </span>
                <span className="text-mint-400">{inr(c.revenuePaise, { compact: true })}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] text-slate-400">
            <BarChart3 size={13} className="mb-1 text-brand-300" />
            Attribution is first-touch from lead source. It is deliberately simple and visible — not a hidden model.
          </div>
        </Card>
      </div>
    </div>
  );
}
