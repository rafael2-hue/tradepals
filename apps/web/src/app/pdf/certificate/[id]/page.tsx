import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { readSubscription, SUBSCRIBE_PATH } from "@/lib/subscription";
import { certDisplayName, type CertType } from "@/lib/certificates-types";
import PrintControls from "@/components/PrintControls";
import { CertForm, type Biz } from "@/components/cert-pdf/CertForms";
import type { Row } from "@/components/cert-pdf/primitives";

export const dynamic = "force-dynamic";

/** WEB-427 — every one of the 10 CertTypes resolves to its own layout/label. The old
 *  allow-list omitted solar_pv / battery_storage / dno_notification, so those fell back
 *  to "eicr" and printed the wrong title. This list is the full CertType union. */
const CERT_TYPES: CertType[] = [
  "eicr",
  "eic",
  "meiwc",
  "pat",
  "fire_alarm",
  "emergency_lighting",
  "ev_charger",
  "solar_pv",
  "battery_storage",
  "dno_notification",
];
function typeOf(t: unknown): CertType {
  return (CERT_TYPES as string[]).includes(t as string) ? (t as CertType) : "eicr";
}

/** WEB-435 — the browser tab title = the cert's display name, so the reader's Save-as
 *  (from the new tab opened by Download, WEB-434) defaults to `{number} – {label}`. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return { title: "Certificate" };
  const supabase = await createClient();
  const { data } = await supabase
    .from("eicr_certificates")
    .select("certificate_type, certificate_number")
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!data) return { title: "Certificate" };
  const row = data as { certificate_type: string | null; certificate_number: string | null };
  return { title: certDisplayName(row.certificate_number, typeOf(row.certificate_type)) };
}

/**
 * Printable certificate document (WEB-61 · WEB-427). Each certificate type renders as
 * a faithful reproduction of its real official industry form (BS 7671 model forms /
 * MCS / IET layouts), driven off the same `eicr_certificates` row + `type_data` jsonb.
 * Browser print → Save as PDF. The document stays LIGHT — it's a print artifact (#14).
 */
export default async function CertPdfPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");

  const supabase = await createClient();
  // Exports are outside /dashboard, so the proxy's paywall doesn't reach them.
  if (!(await readSubscription(supabase)).hasAccess) redirect(SUBSCRIBE_PATH);
  const { data } = await supabase
    .from("eicr_certificates")
    .select("*")
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!data) return <div className="p-10 text-[15px]">Certificate not found.</div>;
  const r = data as Row;

  const { data: biz } = await supabase
    .from("electricians")
    // WEB-443 — the full company block (reg. no. + company email + address) under the
    // business name. No street-address column exists yet (WEB-411); based_city is the
    // closest available field, so we pull it as the address line for now.
    .select(
      "business_name, logo_url, phone, email, invoice_brand_color, company_number, company_email, based_city, operating_city",
    )
    .eq("id", ctx.userId)
    .maybeSingle();
  const brand = (biz?.invoice_brand_color as string) || "#0d0d0d";
  const type = typeOf(r.certificate_type);

  return (
    <div className="bg-gray-200 py-6 text-[#111] print:bg-white print:py-0">
      <div className="mx-auto max-w-[860px] px-4 print:max-w-none print:px-0">
        <PrintControls />
      </div>
      {/* WEB-433 — `cert-print-doc` is what the scoped print rule in globals.css reveals;
          without it the shared `body * { visibility:hidden }` blanked the whole printout. */}
      <div className="cert-print-doc space-y-6 print:space-y-0">
        <CertForm type={type} r={r} biz={(biz ?? null) as Biz} brand={brand} />
      </div>
    </div>
  );
}
