"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check } from "@/lib/icons";
import { updateProfile, updateBranding } from "@/app/dashboard/settings/actions";
import { HeaderSlot } from "./HeaderSlot";
import { buttonClass } from "./Button";
import { toast } from "@/lib/toast";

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

  // Branding
  const [b, setB] = useState({
    invoice_brand_color: initial.invoice_brand_color || "#007aff",
    invoice_secondary_color: initial.invoice_secondary_color || "#0d0d0d",
    invoice_button_text: initial.invoice_button_text || "Pay now",
  });
  const [bPending, bStart] = useTransition();

  // WEB-479 — invoice/certificate branding fields the vision + real BS 7671 certs
  // need. NONE of these have a column on `electricians` yet (verified against the
  // live schema via PostgREST: vat_number / payment_terms / niceic_number /
  // napit_number / stroma_number all return 42703 "column does not exist"). They
  // are rendered so the UI is ready, but deliberately kept OUT of every update
  // payload — PostgREST rejects the ENTIRE update on an unknown column, which would
  // break the whole profile save. Once a migration adds the columns, add them to
  // profile/page.tsx's select + Initial + updateProfile's payload and drop the note.
  const [d, setD] = useState({
    vat_number: "",
    payment_terms: "",
    niceic_number: "",
    napit_number: "",
    stroma_number: "",
  });

  const [copied, setCopied] = useState(false);

  // Save actions live in the pinned PageHeader (rule #16); status goes through the
  // one toast surface (rule #18), not inline "Saved ✓". Callable from the portaled
  // header button (onClick) or the form's Enter-key submit — the event is optional.
  function saveProfile(e?: React.FormEvent) {
    e?.preventDefault();
    pStart(async () => {
      const { error } = await updateProfile(p);
      if (error) toast.error(error);
      else {
        toast.success("Profile saved");
        router.refresh();
      }
    });
  }

  function saveBranding(e?: React.FormEvent) {
    e?.preventDefault();
    bStart(async () => {
      const { error } = await updateBranding(b);
      if (error) toast.error(error);
      else {
        toast.success("Branding saved");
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

        {/* WEB-479 — VAT · payment terms · scheme registrations. These appear on
            invoices + real certs. NOT persisted yet: `electricians` has no column
            for them, so they're intentionally left out of updateProfile's payload
            (an unknown column would make PostgREST reject the whole save). */}
        <div className="mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12px] font-medium text-muted">Invoice &amp; certificate details</span>
            <span className="text-[11px] text-faint">New — not saved yet</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>VAT number</span>
              <input className={FIELD} value={d.vat_number} onChange={(e) => setD({ ...d, vat_number: e.target.value })} placeholder="e.g. GB123456789" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>Payment terms</span>
              <input className={FIELD} value={d.payment_terms} onChange={(e) => setD({ ...d, payment_terms: e.target.value })} placeholder="e.g. Payment due within 14 days" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>NICEIC registration</span>
              <input className={FIELD} value={d.niceic_number} onChange={(e) => setD({ ...d, niceic_number: e.target.value })} placeholder="Optional" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>NAPIT registration</span>
              <input className={FIELD} value={d.napit_number} onChange={(e) => setD({ ...d, napit_number: e.target.value })} placeholder="Optional" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={LABEL}>Stroma registration</span>
              <input className={FIELD} value={d.stroma_number} onChange={(e) => setD({ ...d, stroma_number: e.target.value })} placeholder="Optional" />
            </label>
          </div>
        </div>
        {/* Save profile lives in the pinned header (rule #16), not at the card bottom. */}
        <HeaderSlot>
          <button type="button" onClick={() => saveProfile()} disabled={pPending} title="Save profile" className={buttonClass("primary")}>
            {pPending ? "Saving…" : "Save profile"}
          </button>
        </HeaderSlot>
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
            className="flex h-[42px] items-center gap-2 rounded-xl border border-line px-3.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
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
          <HeaderSlot>
            <button type="button" onClick={() => saveBranding()} disabled={bPending} title="Save branding" className={buttonClass("primary")}>
              {bPending ? "Saving…" : "Save branding"}
            </button>
          </HeaderSlot>
        ) : null}
      </form>
    </div>
  );
}
