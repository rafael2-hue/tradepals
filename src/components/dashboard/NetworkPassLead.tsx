"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Share2, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { buttonClass } from "./Button";
import AmountInput from "./AmountInput";
import { toast } from "@/lib/toast";
import { passLead } from "@/app/dashboard/jobs/actions";

export type ReferableJob = { id: string; label: string };

const CUT_KEY = "tp:referral_cut";

/**
 * Pass-a-lead from the Network / Referrals page (WEB-476). Unlike `PassLead` on the
 * job detail (which already knows its jobId), here the owner first PICKS which of
 * their open jobs to pass, then sets the recipient's email + referral cut %. Wired to
 * the existing `passLead` server action → `send-referral` edge fn (match → reassign,
 * no account → invite). The chosen cut % is remembered in localStorage so it acts as
 * the owner's default across sessions (there's no per-account default-rate column).
 */
export default function NetworkPassLead({ jobs, defaultCut = 10 }: { jobs: ReferableJob[]; defaultCut?: number }) {
  const router = useRouter();
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [pct, setPct] = useState(defaultCut);
  const [pending, start] = useTransition();

  // Remembered default cut (client-only — no per-account rate column exists yet).
  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(CUT_KEY) : null;
    if (saved) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= 1 && n <= 30) setPct(n);
    }
  }, []);

  const hasJobs = jobs.length > 0;

  function send() {
    if (!jobId || !email.trim()) return;
    const rate = Math.min(30, Math.max(1, Math.round(pct)));
    if (typeof window !== "undefined") window.localStorage.setItem(CUT_KEY, String(rate));
    start(async () => {
      const res = await passLead(jobId, email, note, rate / 100);
      if (res.ok) {
        toast.success(
          res.kind === "assigned"
            ? `Sent to ${res.referee_name} — the lead is now theirs.`
            : `Invite sent to ${res.email} — they'll claim it when they join.`,
        );
        setEmail("");
        setNote("");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  const field =
    "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400";

  return (
    <Menu>
      <MenuButton className={buttonClass("primary")}>
        <Share2 className="h-3.5 w-3.5" /> Pass a lead
      </MenuButton>
      <MenuItems align="end" width={320} closeOnClick={false} className="p-3">
        <p className="text-[13px] font-medium text-ink">Pass a lead to another electrician</p>
        <p className="mt-0.5 text-[12px] text-muted">
          Choose a job, pick who gets it, and set your cut. They get the job; you earn the cut when the customer pays.
        </p>
        {!hasJobs ? (
          <p className="mt-3 rounded-lg border border-line bg-canvas px-3 py-4 text-center text-[12px] text-muted">
            No open jobs to pass right now.
          </p>
        ) : (
          <div className="mt-2.5 flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-[12px] text-muted">
              Job
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className={field}>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Electrician's email"
              className={field}
            />
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Add a note (optional)"
              className={`${field} resize-y`}
            />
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
              disabled={pending || !email.trim() || !jobId}
              className="flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-paper shadow-button transition-colors hover:bg-ink-700 disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send lead
            </button>
          </div>
        )}
      </MenuItems>
    </Menu>
  );
}
