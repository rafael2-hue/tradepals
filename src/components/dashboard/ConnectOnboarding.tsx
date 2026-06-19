"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { submitConnectOnboarding, type ConnectPayload, type ConnectResult } from "@/app/dashboard/settings/actions";

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[14px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

const EMPTY: ConnectPayload = {
  firstName: "",
  lastName: "",
  dobDay: 0,
  dobMonth: 0,
  dobYear: 0,
  line1: "",
  line2: "",
  city: "",
  postalCode: "",
  phone: "",
  email: "",
  sortCode: "",
  accountNumber: "",
  accountHolderName: "",
};

/**
 * Stripe Connect onboarding + bank setup from the web (WEB-55). Collects the
 * fields the create-connect-account edge fn needs and submits to it. Only shown
 * to accounts that can manage bank details.
 */
export default function ConnectOnboarding({
  canSetup,
  alreadyEnabled,
}: {
  canSetup: boolean;
  alreadyEnabled: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [p, setP] = useState<ConnectPayload>(EMPTY);
  const [pending, start] = useTransition();
  const [res, setRes] = useState<ConnectResult | null>(null);

  if (!canSetup) return null;

  function set<K extends keyof ConnectPayload>(key: K, value: ConnectPayload[K]) {
    setP((prev) => ({ ...prev, [key]: value }));
  }

  function submit() {
    setRes(null);
    start(async () => {
      const r = await submitConnectOnboarding(p);
      setRes(r);
      if (r.ok) {
        setOpen(false);
        router.refresh();
      }
    });
  }

  const num = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <h2 className="text-[15px] font-semibold text-ink">{alreadyEnabled ? "Payouts" : "Set up payouts"}</h2>
      <p className="mt-1 text-[13px] text-faint">
        {alreadyEnabled
          ? "Your Stripe Connect account is set up. Re-submit to update your details."
          : "Add your details + bank to take card payments and receive payouts."}
      </p>

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="mt-3 h-[44px] rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600"
        >
          {alreadyEnabled ? "Update bank details" : "Set up payouts"}
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1"><span className={LABEL}>First name</span><input className={FIELD} value={p.firstName} onChange={(e) => set("firstName", e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Last name</span><input className={FIELD} value={p.lastName} onChange={(e) => set("lastName", e.target.value)} /></label>
          </div>
          <div>
            <span className={LABEL}>Date of birth</span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              <input className={FIELD} inputMode="numeric" placeholder="DD" value={p.dobDay || ""} onChange={(e) => set("dobDay", num(e.target.value))} />
              <input className={FIELD} inputMode="numeric" placeholder="MM" value={p.dobMonth || ""} onChange={(e) => set("dobMonth", num(e.target.value))} />
              <input className={FIELD} inputMode="numeric" placeholder="YYYY" value={p.dobYear || ""} onChange={(e) => set("dobYear", num(e.target.value))} />
            </div>
          </div>
          <label className="flex flex-col gap-1"><span className={LABEL}>Address line 1</span><input className={FIELD} value={p.line1} onChange={(e) => set("line1", e.target.value)} /></label>
          <label className="flex flex-col gap-1"><span className={LABEL}>Address line 2 (optional)</span><input className={FIELD} value={p.line2} onChange={(e) => set("line2", e.target.value)} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1"><span className={LABEL}>City</span><input className={FIELD} value={p.city} onChange={(e) => set("city", e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Postcode</span><input className={FIELD} value={p.postalCode} onChange={(e) => set("postalCode", e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={p.phone} onChange={(e) => set("phone", e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} type="email" value={p.email} onChange={(e) => set("email", e.target.value)} /></label>
          </div>
          <div className="border-t border-line pt-3">
            <p className="text-[12px] uppercase tracking-wide text-faint">Bank account</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1"><span className={LABEL}>Sort code</span><input className={FIELD} inputMode="numeric" placeholder="00-00-00" value={p.sortCode} onChange={(e) => set("sortCode", e.target.value)} /></label>
              <label className="flex flex-col gap-1"><span className={LABEL}>Account number</span><input className={FIELD} inputMode="numeric" value={p.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} /></label>
              <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Account holder name</span><input className={FIELD} value={p.accountHolderName} onChange={(e) => set("accountHolderName", e.target.value)} /></label>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button onClick={submit} disabled={pending} className="flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600 disabled:opacity-60">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit
            </button>
            <button onClick={() => setOpen(false)} className="text-[14px] text-muted hover:text-ink">Cancel</button>
          </div>
        </div>
      )}

      {res && !res.ok ? <p className="mt-3 text-[13px] text-red-600">{res.error}</p> : null}
      {res?.ok ? (
        <p className="mt-3 text-[13px] text-green-600">
          Saved. Card payments {res.chargesEnabled ? "enabled" : "pending"}, payouts {res.payoutsEnabled ? "enabled" : "pending"}.
          {res.requirementsDue && res.requirementsDue.length > 0 ? " Stripe still needs a few more details." : ""}
        </p>
      ) : null}
    </div>
  );
}
