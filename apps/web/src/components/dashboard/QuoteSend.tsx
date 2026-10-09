"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send, Loader2 } from "@/lib/icons";
import { sendQuote } from "@/app/dashboard/quotes/actions";

/** Email the quote to the customer (WEB-58) via the send-quote edge fn. */
export default function QuoteSend({ jobId, hasEmail }: { jobId: string; hasEmail: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function send() {
    setMsg(null);
    start(async () => {
      const r = await sendQuote(jobId);
      if (r.ok) {
        setMsg({ ok: true, text: "Quote emailed to the customer." });
        router.refresh();
      } else {
        setMsg({ ok: false, text: r.error || "Couldn't send the quote." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        onClick={send}
        disabled={pending}
        className="flex h-[44px] items-center justify-center gap-2 rounded-full bg-primary text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to customer
      </button>
      {!hasEmail ? <p className="text-[12px] text-faint">Tip: add a customer email so it can be delivered.</p> : null}
      {msg ? <p className={`text-[13px] ${msg.ok ? "text-green-600" : "text-red-600"}`}>{msg.text}</p> : null}
    </div>
  );
}
