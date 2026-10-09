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
  vat_number: string;
  payment_terms: string;
  niceic_number: string;
  napit_number: string;
  stroma_number: string;
};

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const H2 = "text-[14px] font-semibold text-ink";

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
  const [pending, start] = useTransition();

  // Branding — remembered as loaded, so Save only writes it when it changed.
  const [b0] = useState({
    invoice_brand_color: initial.invoice_brand_color || "#007aff",
    invoice_secondary_color: initial.invoice_secondary_color || "#0d0d0d",
    invoice_button_text: initial.invoice_button_text || "Pay now",
  });
  const [b, setB] = useState(b0);

  // WEB-479 — invoice/certificate branding fields (VAT · payment terms · scheme
  // registrations). The columns now exist on `electricians`, so these are read
  // from the profile row and saved alongside the rest of the profile (see
  // saveProfile → updateProfile).
  const [d, setD] = useState({
    vat_number: initial.vat_number,
    payment_terms: initial.payment_terms,
    niceic_number: initial.niceic_number,
    napit_number: initial.napit_number,
    stroma_number: initial.stroma_number,
  });

  const [copied, setCopied] = useState(false);

  // One Save, in the pinned PageHeader (rule #16; simplicity first, founder, 9 Oct 2026):
  // the profile, then the branding when it changed. Status goes through the one toast
  // surface (rule #18). Callable from the header button or the form's Enter-key submit.
  function save(e?: React.FormEvent) {
    e?.preventDefault();
    start(async () => {
      const { error } = await updateProfile({ ...p, ...d });
      if (error) {
        toast.error(error);
        return;
      }
      if (canBranding && JSON.stringify(b) !== JSON.stringify(b0)) {
        const r = await updateBranding(b);
        if (r.error) {
          toast.error(r.error);
          return;
        }
      }
      toast.success("Saved");
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={save} className="space-y-10">
        {/* Company profile (WEB-412) */}
        <section>
          <h2 className={H2}>Company profile</h2>
          <p className="mt-0.5 text-[13px] text-faint">Shown on your quotes, invoices and customer portal.</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className={LABEL}>Company name</span>
              <input className={FIELD} value={p.business_name} onChange={(e) => setP({ ...p, business_name: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Company email</span>
              <input className={FIELD} type="email" value={p.company_email} onChange={(e) => setP({ ...p, company_email: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Company phone</span>
              <input className={FIELD} value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Company number</span>
              <input className={FIELD} value={p.company_number} onChange={(e) => setP({ ...p, company_number: e.target.value })} placeholder="Optional" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>City based in</span>
              <input className={FIELD} value={p.based_city} onChange={(e) => setP({ ...p, based_city: e.target.value })} placeholder="e.g. Manchester" />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className={LABEL}>City / area operated in</span>
              <input className={FIELD} value={p.operating_city} onChange={(e) => setP({ ...p, operating_city: e.target.value })} placeholder="e.g. Greater Manchester" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Your first name</span>
              <input className={FIELD} value={p.first_name} onChange={(e) => setP({ ...p, first_name: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Your last name</span>
              <input className={FIELD} value={p.last_name} onChange={(e) => setP({ ...p, last_name: e.target.value })} />
            </label>
          </div>
        </section>

        {/* WEB-479 — VAT · payment terms · scheme registrations. Persisted to
            `electricians` and saved together with the rest of the profile; VAT
            flows onto the generated invoice PDF (WEB-411). */}
        <section>
          <h2 className={H2}>Invoices and certificates</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>VAT number</span>
              <input className={FIELD} value={d.vat_number} onChange={(e) => setD({ ...d, vat_number: e.target.value })} placeholder="e.g. GB123456789" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Payment terms</span>
              <input className={FIELD} value={d.payment_terms} onChange={(e) => setD({ ...d, payment_terms: e.target.value })} placeholder="e.g. Payment due within 14 days" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>NICEIC registration</span>
              <input className={FIELD} value={d.niceic_number} onChange={(e) => setD({ ...d, niceic_number: e.target.value })} placeholder="Optional" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>NAPIT registration</span>
              <input className={FIELD} value={d.napit_number} onChange={(e) => setD({ ...d, napit_number: e.target.value })} placeholder="Optional" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Stroma registration</span>
              <input className={FIELD} value={d.stroma_number} onChange={(e) => setD({ ...d, stroma_number: e.target.value })} placeholder="Optional" />
            </label>
          </div>
        </section>

        {/* Invoice branding */}
        <section>
          <h2 className={H2}>Invoice branding</h2>
          <p className="mt-0.5 text-[13px] text-faint">
            How your invoices and pay page look.{canBranding ? "" : " Ask an admin to change these."}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Brand colour</span>
              <div className="flex items-center gap-2">
                <input type="color" disabled={!canBranding} value={b.invoice_brand_color} onChange={(e) => setB({ ...b, invoice_brand_color: e.target.value })} className="h-[40px] w-11 shrink-0 rounded-lg border border-line bg-canvas disabled:opacity-50" />
                <input disabled={!canBranding} className={FIELD} value={b.invoice_brand_color} onChange={(e) => setB({ ...b, invoice_brand_color: e.target.value })} />
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Secondary colour</span>
              <div className="flex items-center gap-2">
                <input type="color" disabled={!canBranding} value={b.invoice_secondary_color} onChange={(e) => setB({ ...b, invoice_secondary_color: e.target.value })} className="h-[40px] w-11 shrink-0 rounded-lg border border-line bg-canvas disabled:opacity-50" />
                <input disabled={!canBranding} className={FIELD} value={b.invoice_secondary_color} onChange={(e) => setB({ ...b, invoice_secondary_color: e.target.value })} />
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Pay button text</span>
              <input disabled={!canBranding} className={FIELD} value={b.invoice_button_text} onChange={(e) => setB({ ...b, invoice_button_text: e.target.value })} />
            </label>
          </div>
        </section>

        <HeaderSlot>
          <button type="button" onClick={() => save()} disabled={pending} title="Save" className={buttonClass("primary")}>
            {pending ? "Saving…" : "Save"}
          </button>
        </HeaderSlot>
      </form>

      {/* Your quote link */}
      <section>
        <h2 className={H2}>Your quote link</h2>
        <p className="mt-0.5 text-[13px] text-faint">Share this so customers can self-quote.</p>
        <div className="mt-3 flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg border border-line bg-canvas px-3 py-2.5 text-[13px] text-ink">{quoteUrl}</code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(`https://${quoteUrl}`).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              });
            }}
            className="flex h-[40px] items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>
    </>
  );
}
