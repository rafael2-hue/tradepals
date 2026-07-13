"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check } from "@/lib/icons";
import { updateProfile, updateBranding } from "@/app/dashboard/settings/actions";

type Initial = {
  business_name: string;
  company_email: string;
  company_number: string;
  based_city: string;
  operating_city: string;
  first_name: string;
  last_name: string;
  phone: string;
  invoice_brand_color: string;
  invoice_secondary_color: string;
  invoice_button_text: string;
  slug: string;
};

const FIELD =
  "h-[46px] w-full rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[13px] font-medium text-muted";

function Saved() {
  return <span className="text-[13px] text-green-600">Saved ✓</span>;
}

export default function SettingsForm({
  initial,
  canBranding,
}: {
  initial: Initial;
  canBranding: boolean;
}) {
  const router = useRouter();
  const quoteUrl = `tradepals.co/${initial.slug}`;

  // Profile — company-based (WEB-412)
  const [p, setP] = useState({
    business_name: initial.business_name,
    company_email: initial.company_email,
    company_number: initial.company_number,
    based_city: initial.based_city,
    operating_city: initial.operating_city,
    first_name: initial.first_name,
    last_name: initial.last_name,
    phone: initial.phone,
  });
  const [pPending, pStart] = useTransition();
  const [pState, setPState] = useState<"idle" | "saved" | string>("idle");

  // Branding
  const [b, setB] = useState({
    invoice_brand_color: initial.invoice_brand_color || "#007aff",
    invoice_secondary_color: initial.invoice_secondary_color || "#0d0d0d",
    invoice_button_text: initial.invoice_button_text || "Pay now",
  });
  const [bPending, bStart] = useTransition();
  const [bState, setBState] = useState<"idle" | "saved" | string>("idle");

  const [copied, setCopied] = useState(false);

  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setPState("idle");
    pStart(async () => {
      const { error } = await updateProfile(p);
      if (error) setPState(error);
      else {
        setPState("saved");
        router.refresh();
      }
    });
  }

  function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    setBState("idle");
    bStart(async () => {
      const { error } = await updateBranding(b);
      if (error) setBState(error);
      else {
        setBState("saved");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Company profile (WEB-412) */}
      <form onSubmit={saveProfile} className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-[14px] font-semibold text-ink">Company profile</h2>
        <p className="mt-0.5 text-[13px] text-faint">Shown on your quotes, invoices and customer portal.</p>
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={LABEL}>Company name</span>
            <input className={FIELD} value={p.business_name} onChange={(e) => setP({ ...p, business_name: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Company email</span>
            <input className={FIELD} type="email" value={p.company_email} onChange={(e) => setP({ ...p, company_email: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Company phone</span>
            <input className={FIELD} value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Company number</span>
            <input className={FIELD} value={p.company_number} onChange={(e) => setP({ ...p, company_number: e.target.value })} placeholder="Optional" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>City based in</span>
            <input className={FIELD} value={p.based_city} onChange={(e) => setP({ ...p, based_city: e.target.value })} placeholder="e.g. Manchester" />
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={LABEL}>City / area operated in</span>
            <input className={FIELD} value={p.operating_city} onChange={(e) => setP({ ...p, operating_city: e.target.value })} placeholder="e.g. Greater Manchester" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Your first name</span>
            <input className={FIELD} value={p.first_name} onChange={(e) => setP({ ...p, first_name: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Your last name</span>
            <input className={FIELD} value={p.last_name} onChange={(e) => setP({ ...p, last_name: e.target.value })} />
          </label>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="submit" disabled={pPending} className="h-[44px] rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60">
            {pPending ? "Saving…" : "Save profile"}
          </button>
          {pState === "saved" ? <Saved /> : pState !== "idle" ? <span className="text-[13px] text-red-600">{pState}</span> : null}
        </div>
      </form>

      {/* Your quote link */}
      <div className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-[14px] font-semibold text-ink">Your quote link</h2>
        <p className="mt-0.5 text-[13px] text-faint">Share this so customers can self-quote.</p>
        <div className="mt-3 flex items-center gap-2">
          <code className="flex-1 truncate rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-ink">{quoteUrl}</code>
          <button
            onClick={() => {
              navigator.clipboard.writeText(`https://${quoteUrl}`).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              });
            }}
            className="flex h-[42px] items-center gap-2 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Invoice branding */}
      <form onSubmit={saveBranding} className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-[14px] font-semibold text-ink">Invoice branding</h2>
        <p className="mt-0.5 text-[13px] text-faint">
          How your invoices + pay page look.{canBranding ? "" : " Ask an admin to change these."}
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Brand colour</span>
            <div className="flex items-center gap-2">
              <input type="color" disabled={!canBranding} value={b.invoice_brand_color} onChange={(e) => setB({ ...b, invoice_brand_color: e.target.value })} className="h-[46px] w-12 rounded-xl border border-line bg-canvas disabled:opacity-50" />
              <input disabled={!canBranding} className={FIELD} value={b.invoice_brand_color} onChange={(e) => setB({ ...b, invoice_brand_color: e.target.value })} />
            </div>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Secondary colour</span>
            <div className="flex items-center gap-2">
              <input type="color" disabled={!canBranding} value={b.invoice_secondary_color} onChange={(e) => setB({ ...b, invoice_secondary_color: e.target.value })} className="h-[46px] w-12 rounded-xl border border-line bg-canvas disabled:opacity-50" />
              <input disabled={!canBranding} className={FIELD} value={b.invoice_secondary_color} onChange={(e) => setB({ ...b, invoice_secondary_color: e.target.value })} />
            </div>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Pay button text</span>
            <input disabled={!canBranding} className={FIELD} value={b.invoice_button_text} onChange={(e) => setB({ ...b, invoice_button_text: e.target.value })} />
          </label>
        </div>
        {canBranding ? (
          <div className="mt-4 flex items-center gap-3">
            <button type="submit" disabled={bPending} className="h-[44px] rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60">
              {bPending ? "Saving…" : "Save branding"}
            </button>
            {bState === "saved" ? <Saved /> : bState !== "idle" ? <span className="text-[13px] text-red-600">{bState}</span> : null}
          </div>
        ) : null}
      </form>
    </div>
  );
}
