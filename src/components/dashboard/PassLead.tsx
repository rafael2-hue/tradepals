"use client";

import { useState, useTransition } from "react";
import { Share2, Loader2 } from "lucide-react";
import { passLead, type SendReferralResult } from "@/app/dashboard/jobs/actions";

/**
 * Pass-a-lead from the job detail (WEB-49). Pick a recipient by email + a
 * referrer commission %, then send via the `send-referral` edge fn (match →
 * reassign, no account → invite). Only rendered when the account can pass leads.
 */
export default function PassLead({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [pct, setPct] = useState(10);
  const [result, setResult] = useState<SendReferralResult | null>(null);
  const [pending, start] = useTransition();

  function send() {
    if (!email.trim()) return;
    setResult(null);
    const rate = Math.min(30, Math.max(1, Math.round(pct))) / 100;
    start(async () => {
      const res = await passLead(jobId, email, note, rate);
      setResult(res);
      if (res.ok) {
        setEmail("");
        setNote("");
      }
    });
  }

  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <Share2 className="h-4 w-4 text-faint" />
        <h3 className="text-[15px] font-semibold text-ink">Pass this lead</h3>
      </div>

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="mt-4 h-[44px] w-full rounded-full border border-line bg-paper text-[14px] font-medium text-ink hover:bg-canvas"
        >
          Refer to another electrician
        </button>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Electrician's email"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink outline-none placeholder:text-faint focus:border-brand-400"
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Add a note (optional)"
            className="w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink outline-none placeholder:text-faint focus:border-brand-400"
          />
          <label className="flex items-center justify-between gap-3 text-[13px] text-muted">
            <span>Your cut</span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={30}
                value={pct}
                onChange={(e) => setPct(Number(e.target.value))}
                className="w-16 rounded-lg border border-line bg-canvas px-2 py-1.5 text-right text-[14px] text-ink outline-none focus:border-brand-400"
              />
              <span className="text-ink">%</span>
            </span>
          </label>
          <button
            onClick={send}
            disabled={pending || !email.trim()}
            className="flex h-[44px] items-center justify-center gap-2 rounded-full border border-line bg-paper text-[14px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send lead
          </button>
        </div>
      )}

      {result?.ok === true ? (
        <p className="mt-3 text-[13px] text-green-600">
          {result.kind === "assigned"
            ? `Sent to ${result.referee_name} — the lead is now theirs.`
            : `Invite sent to ${result.email} — they'll claim the lead when they join.`}
        </p>
      ) : null}
      {result && result.ok === false ? (
        <p className="mt-3 text-[13px] text-red-600">{result.error}</p>
      ) : null}
    </div>
  );
}
