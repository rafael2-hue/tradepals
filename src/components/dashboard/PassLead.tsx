"use client";

import { useState, useTransition } from "react";
import { Share2, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import AmountInput from "./AmountInput";
import { passLead, type SendReferralResult } from "@/app/dashboard/jobs/actions";

/**
 * Pass-a-lead from the job detail (WEB-49 / WEB-211): a compact "Refer" utility button
 * in the actions row that opens a popover form — recipient email + commission %, sent via
 * the `send-referral` edge fn (match → reassign, no account → invite). Folded into the
 * actions row so it reads as a proper secondary action, not a stray block. Only rendered
 * when the account can pass leads.
 */
export default function PassLead({ jobId }: { jobId: string }) {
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

  const field =
    "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400";

  return (
    <Menu>
      <MenuButton className="flex items-center gap-1.5 rounded-lg border border-line bg-paper px-4 py-2 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas data-[open]:bg-canvas">
        <Share2 className="h-4 w-4 text-muted" /> Refer
      </MenuButton>
      <MenuItems align="start" width={300} closeOnClick={false} className="p-3">
        <p className="text-[13px] font-medium text-ink">Refer to another electrician</p>
        <p className="mt-0.5 text-[12px] text-muted">Pass this lead — they get the job, you take a cut.</p>
        <div className="mt-2.5 flex flex-col gap-2">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Electrician's email" className={field} />
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Add a note (optional)" className={`${field} resize-y`} />
          <label className="flex items-center justify-between gap-3 text-[13px] text-muted">
            <span>Your cut</span>
            <span className="flex items-center gap-1">
              <AmountInput
                decimals={0}
                min={1}
                max={30}
                value={pct}
                onChange={(n) => setPct(n)}
                className="w-16 rounded-lg border border-line bg-canvas px-2 py-1.5 text-right text-[13px] text-ink outline-none focus:border-brand-400"
              />
              <span className="text-ink">%</span>
            </span>
          </label>
          <button
            onClick={send}
            disabled={pending || !email.trim()}
            className="flex items-center justify-center gap-2 rounded-lg border border-line bg-paper px-4 py-2 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send lead
          </button>
          {result?.ok === true ? (
            <p className="text-[12px] text-green-600">
              {result.kind === "assigned"
                ? `Sent to ${result.referee_name} — the lead is now theirs.`
                : `Invite sent to ${result.email} — they'll claim it when they join.`}
            </p>
          ) : null}
          {result && result.ok === false ? <p className="text-[12px] text-red-600">{result.error}</p> : null}
        </div>
      </MenuItems>
    </Menu>
  );
}
