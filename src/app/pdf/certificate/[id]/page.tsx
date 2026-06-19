import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";
import PrintControls from "@/components/PrintControls";

export const dynamic = "force-dynamic";

function fullDate(s: string | null | undefined): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—";
}
function typeOf(t: unknown): CertType {
  return t === "eic" || t === "meiwc" ? t : "eicr";
}

type Row = Record<string, unknown>;
function Field({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="text-sm">{value ? String(value) : "—"}</p>
    </div>
  );
}

/** Printable certificate document (WEB-61 PDF) — browser print → Save as PDF. */
export default async function CertPdfPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");

  const supabase = await createClient();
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
    .select("business_name, logo_url, phone, email, invoice_brand_color")
    .eq("id", ctx.userId)
    .maybeSingle();
  const brand = (biz?.invoice_brand_color as string) || "#007aff";
  const meta = CERT_TYPE_META[typeOf(r.certificate_type)];
  const circuits = Array.isArray(r.circuits) ? (r.circuits as Row[]) : [];
  const observations = Array.isArray(r.observations) ? (r.observations as Row[]) : [];

  return (
    <div className="mx-auto max-w-4xl bg-white p-8 text-[#0d0d0d]">
      <PrintControls />

      <div className="flex items-start justify-between border-b-2 pb-4" style={{ borderColor: brand }}>
        <div>
          {biz?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={biz.logo_url as string} alt="" className="mb-2 h-12 object-contain" />
          ) : null}
          <p className="text-xl font-semibold">{biz?.business_name ?? "Your business"}</p>
          <p className="text-sm text-gray-600">{[biz?.phone, biz?.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="max-w-[45%] text-right">
          <p className="text-lg font-bold" style={{ color: brand }}>
            {meta.label}
          </p>
          <p className="text-xs text-gray-600">{meta.full}</p>
          {r.certificate_number ? <p className="mt-1 text-sm">No. {String(r.certificate_number)}</p> : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <Field label="Client" value={r.client_name} />
        <Field label="Installation address" value={r.installation_address} />
        <Field label="Description" value={r.installation_description} />
        <Field label="Date of inspection" value={fullDate(r.date_of_inspection as string)} />
        <Field label="Next inspection due" value={fullDate(r.date_of_next_inspection as string)} />
        <Field label="Certification body" value={r.certification_body} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 border-t pt-4">
        <Field label="Contractor" value={r.contractor_name} />
        <Field label="Registration" value={r.contractor_registration} />
        <Field label="Inspector" value={r.inspector_name} />
        <Field label="Supply / earthing" value={[r.supply_type, r.earthing_type].filter(Boolean).join(" / ")} />
      </div>

      {circuits.length > 0 ? (
        <div className="mt-6">
          <p className="text-xs uppercase tracking-wide text-gray-500">Circuit details</p>
          <table className="mt-1.5 w-full text-left text-[11px]">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-1 pr-2">No.</th>
                <th className="py-1 pr-2">Designation</th>
                <th className="py-1 pr-2">OCPD</th>
                <th className="py-1 pr-2 text-right">A</th>
                <th className="py-1 pr-2 text-right">Zs Ω</th>
                <th className="py-1 pr-2 text-right">IR L-N</th>
                <th className="py-1 pr-2 text-right">RCD ms</th>
                <th className="py-1 text-right">Pol.</th>
              </tr>
            </thead>
            <tbody>
              {circuits.map((c, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="py-1 pr-2">{String(c.circuitNumber ?? i + 1)}</td>
                  <td className="py-1 pr-2">{String(c.circuitDesignation ?? "")}</td>
                  <td className="py-1 pr-2">{String(c.overcurrentDevice ?? "")}</td>
                  <td className="py-1 pr-2 text-right">{c.overcurrentRating ? String(c.overcurrentRating) : ""}</td>
                  <td className="py-1 pr-2 text-right">{c.zs ? String(c.zs) : ""}</td>
                  <td className="py-1 pr-2 text-right">{c.insulationResistanceLN ? String(c.insulationResistanceLN) : ""}</td>
                  <td className="py-1 pr-2 text-right">{c.rcdTripTime ? String(c.rcdTripTime) : ""}</td>
                  <td className="py-1 text-right">{c.polarity ? "✓" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {observations.length > 0 ? (
        <div className="mt-6">
          <p className="text-xs uppercase tracking-wide text-gray-500">Observations</p>
          <ul className="mt-1.5 space-y-1.5 text-sm">
            {observations.map((o, i) => (
              <li key={i} className="flex gap-2">
                {o.code ? <span className="font-semibold">{String(o.code)}</span> : null}
                <span>
                  {String(o.description ?? "")}
                  {o.location ? ` — ${String(o.location)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 border-t-2 pt-3" style={{ borderColor: brand }}>
        <p className="text-sm">
          <span className="text-gray-500">Overall assessment: </span>
          <span className="font-semibold capitalize">{r.overall_condition ? String(r.overall_condition) : "—"}</span>
        </p>
        {r.overall_comments ? <p className="mt-2 text-sm text-gray-700">{String(r.overall_comments)}</p> : null}
        {r.inspector_name ? (
          <p className="mt-6 text-sm">
            Inspected by <span className="font-medium">{String(r.inspector_name)}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
