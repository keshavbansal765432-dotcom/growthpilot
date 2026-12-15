"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { rediagnoseAction, revisePlanAction } from "@/app/(app)/growth/actions";

export function RediagnoseButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await rediagnoseAction();
            setMsg(`${res.count} findings`);
            router.refresh();
          })
        }
        className="btn-ghost btn-sm"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
        Re-diagnose
      </button>
      {msg && <span className="text-[10px] text-slate-500">{msg}</span>}
    </div>
  );
}

export function RevisePlanButton({ version }: { version: number }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await revisePlanAction();
            setMsg({ ok: res.ok, text: res.ok ? `Plan v${res.version} created · ${res.changes} changes` : "Could not revise" });
            router.refresh();
          })
        }
        className="btn-primary btn-sm"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
        Revise to v{version + 1}
      </button>
      {msg && (
        <span className={`text-[10px] ${msg.ok ? "text-mint-400" : "text-coral-400"}`}>{msg.text}</span>
      )}
    </div>
  );
}

export function GenerateContentButton({ onDone }: { onDone?: (summary: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      className="btn-ghost btn-sm"
      onClick={() =>
        start(async () => {
          const res = await fetch("/api/content/generate", { method: "POST" });
          const json = await res.json();
          onDone?.(json.summary ?? "Generated");
        })
      }
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
      Generate assets
    </button>
  );
}
