"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { finishDetails } from "@/app/dashboard/finish-actions";

/** Paths a door sign-up can use before finishing the sign-up. */
const OPEN = ["/dashboard/capture", "/dashboard/certificates", "/dashboard/door"];

const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";

/**
 * Door sign-ups go straight into Capture with only a name and an email. The first
 * time they open anything else, this asks for the rest — company name, phone and a
 * password — over the page, then gets out of the way (founder plan, 3 Oct 2026).
 */
export default function FinishDetails() {
  const { ctx } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);

  const path = pathname.replace(/^\/demo(?=\/|$)/, "/dashboard");
  if (!ctx?.needsDetails || closed || OPEN.some((p) => path === p || path.startsWith(`${p}/`))) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-t-2xl bg-paper p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-lift sm:rounded-2xl">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Finish setting up</h2>
        <p className="mt-1 text-[14px] text-muted">A few details to unlock the rest of TradePals.</p>
        <form
          className="mt-5 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setBusy(true);
            const res = await finishDetails({ company, phone, password });
            setBusy(false);
            if (res.error) return setError(res.error);
            setClosed(true);
            router.refresh();
          }}
        >
          <input required autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" className={FIELD} />
          <input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className={FIELD} />
          <input
            required
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a password"
            className={FIELD}
          />
          {error ? <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary transition-colors hover:bg-primary-hover text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving…" : "Continue"}
          </button>
        </form>
        <button type="button" onClick={() => router.push("/dashboard/capture")} className="mt-4 w-full text-[14px] font-medium text-muted">
          Back to Capture
        </button>
      </div>
    </div>
  );
}
