"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CalendarPlus,
  Check,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { Channel } from "@/lib/db/types";
import type { AssetRow } from "@/lib/content/service";
import {
  createBriefAction,
  publishAssetNowAction,
  regenerateBriefAction,
  scheduleAssetAction,
} from "@/app/(app)/content/actions";
import { Badge, Card } from "@/components/common/ui";
import { cn } from "@/lib/utils/cn";

const CHANNELS: { key: Channel; label: string; tone: string }[] = [
  { key: "linkedin", label: "LinkedIn", tone: "brand" },
  { key: "bluesky", label: "Bluesky", tone: "violet" },
  { key: "email", label: "Email", tone: "amber" },
  { key: "instagram", label: "Instagram", tone: "coral" },
  { key: "x", label: "X thread", tone: "slate" },
  { key: "ad", label: "Ad copy", tone: "mint" },
];

export function NewBriefForm() {
  const [pending, start] = useTransition();
  const [goal, setGoal] = useState("Generate more qualified leads");
  const [angle, setAngle] = useState("proof-led follow-up");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="space-y-2.5">
      <div>
        <label className="label">Goal</label>
        <input className="input" value={goal} onChange={(e) => setGoal(e.target.value)} />
      </div>
      <div>
        <label className="label">Angle</label>
        <input className="input" value={angle} onChange={(e) => setAngle(e.target.value)} placeholder="e.g. case study, new segment, pricing" />
      </div>
      {error && <p className="text-[11px] text-coral-400">{error}</p>}
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            try {
              const res = await createBriefAction({ goal, angle });
              router.push(`/content/${res.briefId}`);
            } catch (e: any) {
              setError(String(e?.message ?? e));
            }
          })
        }
        className="btn-primary w-full"
      >
        {pending ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
        {pending ? "Writing 6 channel-native assets…" : "Generate content"}
      </button>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="btn-ghost btn-sm"
    >
      {copied ? <Check size={13} className="text-mint-400" /> : <Copy size={13} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function AssetTabs({ briefId, assets }: { briefId: string; assets: AssetRow[] }) {
  const [active, setActive] = useState<Channel>(assets[0]?.channel ?? "linkedin");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  const asset = assets.find((a) => a.channel === active) ?? assets[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CHANNELS.filter((c) => assets.some((a) => a.channel === c.key)).map((c) => (
            <button
              key={c.key}
              onClick={() => setActive(c.key)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs capitalize transition",
                active === c.key
                  ? "bg-brand-600/20 text-brand-200 ring-1 ring-inset ring-brand-500/30"
                  : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await regenerateBriefAction(briefId);
              setMsg({ ok: true, text: `${res.assets} assets regenerated` });
              router.refresh();
            })
          }
          className="btn-ghost btn-sm"
        >
          {pending ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          Regenerate
        </button>
      </div>

      {asset && (
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <Badge tone="slate" className="capitalize">
                {asset.channel} preview
              </Badge>
              <CopyButton text={asset.body} />
            </div>
            <div className="whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-ink-900/60 p-4 text-[13px] leading-relaxed text-slate-200">
              {asset.body}
            </div>
          </Card>

          <div className="space-y-3">
            <Card className="p-4">
              <p className="mono">Publishing</p>
              <div className="mt-2 flex flex-col gap-2">
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await scheduleAssetAction(asset.id);
                      setMsg({ ok: true, text: "Scheduled to the calendar" });
                      router.refresh();
                    })
                  }
                  className="btn-ghost btn-sm w-full"
                >
                  <CalendarPlus size={13} /> Schedule
                </button>
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await publishAssetNowAction(asset.id);
                      setMsg({
                        ok: res.ok,
                        text: res.ok ? `Published${res.url ? `: ${res.url}` : ""}` : `${res.status}: ${res.error ?? ""}`,
                      });
                      router.refresh();
                    })
                  }
                  className="btn-primary btn-sm w-full"
                >
                  {pending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  Publish now
                </button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Policy is per channel in Settings. Approval channels will queue instead of publishing.
              </p>
            </Card>

            <Card className="p-4">
              <p className="mono">Brand voice</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Assets follow the voice derived from your onboarding and samples. Edit any asset before scheduling.
              </p>
              <Link href="/model-card" className="mt-2 inline-flex items-center gap-1 text-[11px] text-brand-300 hover:underline">
                <Sparkles size={11} /> How scoring works
              </Link>
            </Card>
          </div>
        </div>
      )}

      {msg && (
        <p className={cn("text-[11px]", msg.ok ? "text-mint-400" : "text-coral-400")}>{msg.text}</p>
      )}
    </div>
  );
}
