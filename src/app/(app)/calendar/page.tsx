import { CalendarDays, Clock } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/require";
import { calendarPosts } from "@/lib/queries";
import { fmtDateTime } from "@/lib/utils/dates";
import { Badge, Card, EmptyState, PageHeader } from "@/components/common/ui";
import { PostActions, SchedulerButton } from "@/components/calendar/post-actions";
import { getPublishingSettings } from "@/lib/publishing/policy";

export const dynamic = "force-dynamic";

function statusTone(status: string) {
  if (status === "published") return "mint";
  if (status === "awaiting_approval") return "amber";
  if (status === "failed" || status === "blocked") return "coral";
  if (status === "undone") return "slate";
  return "brand";
}

export default async function CalendarPage() {
  const ctx = await requireWorkspace();
  const posts = await calendarPosts(ctx.workspaceId);
  const settings = await getPublishingSettings(ctx.workspaceId);
  const upcoming = posts
    .filter((p) => new Date(p.scheduled_for).getTime() >= Date.now() - 86400_000)
    .sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());
  const history = posts.filter((p) => !upcoming.includes(p)).slice(0, 12);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Publishing & queue"
        title="Calendar"
        description="Real publishing, per-channel policy, and a 30-minute undo window. Approval channels queue here."
        actions={<SchedulerButton />}
      />

      <div className="flex flex-wrap gap-2">
        {Object.entries(settings.publishing).map(([channel, policy]) => (
          <Badge key={channel} tone={policy === "auto" ? "mint" : policy === "approval" ? "amber" : "slate"}>
            <span className="capitalize">{channel}</span>: {policy}
          </Badge>
        ))}
      </div>

      <Card>
        <div className="border-b border-white/[0.07] px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <CalendarDays size={15} className="text-slate-400" /> Upcoming & recent
          </h2>
        </div>
        <div className="divide-y divide-white/5">
          {upcoming.map((p) => (
            <div key={p.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(p.status) as any}>{p.status.replace(/_/g, " ")}</Badge>
                  <Badge tone="violet" className="capitalize">
                    {p.channel}
                  </Badge>
                  <span className="flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock size={10} /> {fmtDateTime(p.scheduled_for)}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">{p.body}</p>
                {p.error && <p className="mt-1 text-[10px] text-coral-400">{p.error}</p>}
              </div>
              <PostActions postId={p.id} status={p.status} url={p.external_url} />
            </div>
          ))}
          {upcoming.length === 0 && (
            <EmptyState
              icon={<CalendarDays size={22} />}
              title="Nothing scheduled"
              description="Generate content and hit Schedule, or run a publish step from the growth plan."
            />
          )}
        </div>
      </Card>

      {history.length > 0 && (
        <Card>
          <div className="border-b border-white/[0.07] px-5 py-3">
            <h2 className="text-sm font-semibold text-white">History</h2>
          </div>
          <div className="divide-y divide-white/5">
            {history.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <Badge tone={statusTone(p.status) as any}>{p.status.replace(/_/g, " ")}</Badge>
                <span className="text-[11px] capitalize text-slate-400">{p.channel}</span>
                <span className="min-w-0 flex-1 truncate text-[11px] text-slate-500">{p.body}</span>
                <span className="text-[10px] text-slate-600">{fmtDateTime(p.scheduled_for)}</span>
                <PostActions postId={p.id} status={p.status} url={p.external_url} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
