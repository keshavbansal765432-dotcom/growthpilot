"use client";

import { useState, useTransition } from "react";
import { Send, PenLine, Loader2, Check, AlertTriangle } from "lucide-react";
import { draftFollowUpAction, sendFollowUpAction } from "@/app/(app)/leads/actions";

export function FollowUpButtons({ leadId }: { leadId: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [mode, setMode] = useState<"send" | "draft" | null>(null);

  const run = (kind: "send" | "draft") => {
    setMode(kind);
    setResult(null);
    start(async () => {
      const res = kind === "send" ? await sendFollowUpAction(leadId) : await draftFollowUpAction(leadId);
      setResult(res);
    });
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <button onClick={() => run("draft")} disabled={pending} className="btn-ghost btn-sm">
          {pending && mode === "draft" ? <Loader2 size={14} className="animate-spin" /> : <PenLine size={14} />}
          Draft
        </button>
        <button onClick={() => run("send")} disabled={pending} className="btn-primary btn-sm">
          {pending && mode === "send" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          Send follow-up
        </button>
      </div>
      {result && (
        <p
          className={`flex items-center gap-1.5 text-[11px] ${result.ok ? "text-mint-400" : "text-amberish-400"}`}
        >
          {result.ok ? <Check size={12} /> : <AlertTriangle size={12} />}
          {result.message}
        </p>
      )}
    </div>
  );
}
