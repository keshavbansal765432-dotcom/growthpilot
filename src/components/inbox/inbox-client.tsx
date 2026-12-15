"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send, Trash2 } from "lucide-react";
import { discardDraftAction, sendDraftAction } from "@/app/(app)/inbox/actions";

export function InboxActions({ messageId, status }: { messageId: string; status: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  if (status !== "draft" && status !== "failed") return null;
  return (
    <div className="flex items-center gap-1.5">
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await sendDraftAction(messageId);
            setMsg(res.ok ? "Sent" : res.message);
            router.refresh();
          })
        }
        className="btn-primary btn-sm"
      >
        {pending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Send
      </button>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            await discardDraftAction(messageId);
            router.refresh();
          })
        }
        className="btn-ghost btn-sm"
      >
        <Trash2 size={12} />
      </button>
      {msg && <span className="text-[10px] text-amberish-400">{msg}</span>}
    </div>
  );
}
