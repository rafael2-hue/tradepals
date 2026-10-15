"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "@/lib/icons";
import { saveBranchLink, leaveBranch, type Branch, type BranchLink } from "@/app/dashboard/branch/actions";
import { toast } from "@/lib/toast";
import { buttonClass } from "./Button";
import { FIELD, FIELD_LABEL } from "./JobDocOverlayKit";

const NO_ONE = "__no_one__";

/**
 * Join, or manage, one wholesaler branch (founder, 14 Oct 2026) — what the QR on the
 * counter poster opens. Once joined, the branch page and every job get "Order parts".
 */
export default function BranchSettings({ branch, link }: { branch: Branch; link: BranchLink | null }) {
  const router = useRouter();
  const [tradeAccount, setTradeAccount] = useState(link?.tradeAccount ?? "");
  const [share, setShare] = useState(link?.shareUpcoming ?? true);
  // Joining: who on the counter told them, so that person gets the credit on the board.
  const askWho = !link && branch.staff.length > 0;
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState<"save" | "leave" | null>(null);

  async function save() {
    if (busy) return;
    if (askWho && !who) {
      toast.error("Pick who told you about TradePals, or No one.");
      return;
    }
    setBusy("save");
    try {
      const r = await saveBranchLink({
        branchId: branch.id,
        tradeAccount,
        shareUpcoming: share,
        referredBy: who === NO_ONE ? "" : who,
      });
      if (r.error) toast.error(r.error);
      else {
        toast.success(link ? "Saved" : `${branch.name} is your branch. Order parts here or from any job.`);
        router.refresh();
      }
    } catch {
      toast.error("Couldn't reach TradePals. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function leave() {
    if (busy || !confirm(`Stop using ${branch.name}?`)) return;
    setBusy("leave");
    try {
      const r = await leaveBranch(branch.id);
      if (r.error) toast.error(r.error);
      else {
        toast.success(`${branch.name} removed`);
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="max-w-[560px]">
      <h2 className="text-[17px] font-semibold text-ink">{branch.name}</h2>
      <p className="mt-1 text-[13px] text-muted">
        {link ? "Your parts are collected here." : "Order a job's parts here and they're ready when you arrive."}
        {branch.phone ? ` ${branch.phone} · ` : " "}
        <span className="whitespace-nowrap">
          Open {branch.opensAt}–{branch.closesAt}.
        </span>
      </p>

      <div className="mt-6 space-y-5">
        {askWho ? (
          <label className="block max-w-[280px]">
            <span className={FIELD_LABEL}>Who told you about TradePals?</span>
            <select className={FIELD} value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="" disabled>
                Choose
              </option>
              {branch.staff.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={NO_ONE}>No one</option>
            </select>
          </label>
        ) : null}

        <label className="block max-w-[280px]">
          <span className={FIELD_LABEL}>Trade account number</span>
          <input
            className={FIELD}
            value={tradeAccount}
            onChange={(e) => setTradeAccount(e.target.value)}
            placeholder="Optional"
            maxLength={40}
            autoComplete="off"
          />
        </label>

        <button
          type="button"
          role="switch"
          aria-checked={share}
          onClick={() => setShare((v) => !v)}
          className="flex items-start gap-3 text-left"
        >
          <span className={`relative mt-0.5 h-[24px] w-[42px] shrink-0 rounded-full transition-colors ${share ? "bg-ink" : "bg-line"}`}>
            <span
              className={`absolute left-0 top-[2px] h-[20px] w-[20px] rounded-full bg-paper shadow-sm transition-transform ${
                share ? "translate-x-[20px]" : "translate-x-[2px]"
              }`}
            />
          </span>
          <span>
            <span className="block text-[14px] font-medium text-ink">Show {branch.name} the jobs I&apos;ve started</span>
            <span className="mt-0.5 block text-[13px] text-muted">
              So the parts can be ready before you ask. Only the job, its date and its parts, never your customer&apos;s name or address.
            </span>
          </span>
        </button>
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={!!busy} className={buttonClass("primary")}>
          {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {link ? "Save" : `Use ${branch.name}`}
        </button>
        {link ? (
          <button type="button" onClick={leave} disabled={!!busy} className={`${buttonClass("utility")} text-red-600 hover:bg-red-50`}>
            Stop using this branch
          </button>
        ) : null}
      </div>
    </section>
  );
}
