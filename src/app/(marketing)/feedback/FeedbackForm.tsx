"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "@/lib/icons";
import { submitMarketingFeedback } from "./actions";

/**
 * The centered feedback card (WEB-325, mock 11) — kind chips, message,
 * optional email, one send button. Client-side only for the form state;
 * submission goes through the anon server action.
 */
const KINDS = [
  {
    key: "idea",
    label: "An idea",
    placeholder: "What should TradePals do that it doesn't today?",
  },
  { key: "broken", label: "Something's broken", placeholder: "What went wrong?" },
  { key: "confusing", label: "Something's confusing", placeholder: "What was confusing?" },
] as const;

export default function FeedbackForm() {
  const [kind, setKind] = useState<string>("idea");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    if (!message.trim()) {
      setError("Add a message first.");
      return;
    }
    setError(null);
    start(async () => {
      const r = await submitMarketingFeedback({ kind, message, email });
      if (r.error) {
        setError(r.error);
        return;
      }
      setDone(true);
    });
  }

  return (
    <div className="mx-auto mt-11 w-full max-w-[560px] rounded-[18px] border border-line p-7 shadow-[0_1px_2px_rgba(13,13,13,0.03)] sm:px-8">
      {done ? (
        <div className="flex items-center justify-center gap-2 py-8 text-[13.5px] font-medium text-green-600">
          <Check className="h-4 w-4" /> Thanks, we&apos;ve got it. We read every one.
        </div>
      ) : (
        <>
          <p className="text-[13.5px] font-semibold text-ink">What kind of feedback?</p>
          <div className="flex flex-wrap gap-2 pb-3.5 pt-4">
            {KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  kind === k.key
                    ? "border-ink bg-ink text-paper"
                    : "border-line text-muted hover:text-ink"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={KINDS.find((k) => k.key === kind)?.placeholder}
            className="mb-2.5 h-[120px] w-full resize-none rounded-[10px] border border-line px-[13px] py-[11px] text-[13px] text-ink outline-none placeholder:text-faint focus:border-ink/40"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email, so we can reply (optional)"
            className="mb-2.5 w-full rounded-[10px] border border-line px-[13px] py-[11px] text-[13px] text-ink outline-none placeholder:text-faint focus:border-ink/40"
          />
          {error ? <p className="pb-1 text-xs text-red-600">{error}</p> : null}
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-ink py-[11px] text-center text-[13.5px] font-semibold text-paper disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send it
          </button>
          <p className="pt-3 text-center text-xs text-faint">
            We read every one. The good ideas end up on the What&apos;s new page.
          </p>
        </>
      )}
    </div>
  );
}
