import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { getQuote } from "@/lib/quotes";
import { createClient } from "@/lib/supabase/server";
import { readSubscription, SUBSCRIBE_PATH } from "@/lib/subscription";
import PrintControls from "@/components/PrintControls";

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

/** Printable quote document (WEB-58 PDF) — browser print → Save as PDF. */
export default async function QuotePdfPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");

  const supabase = await createClient();
  // Exports are outside /dashboard, so the proxy's paywall doesn't reach them.
  if (!(await readSubscription(supabase)).hasAccess) redirect(SUBSCRIBE_PATH);

  const detail = await getQuote(ctx, id);
  if (!detail) return <div className="p-10 text-[15px]">Quote not found.</div>;

  const { data: biz } = await supabase
    .from("electricians")
    .select("business_name, logo_url, phone, email, invoice_brand_color")
    .eq("id", ctx.userId)
    .maybeSingle();
  const brand = (biz?.invoice_brand_color as string) || "#007aff";
  const q = detail.official ?? detail.estimate;
  const lineItems = q?.line_items ?? [];
  const materials = q?.materials ?? [];
  const total = q?.total_estimate_high ?? q?.total_estimate_low ?? 0;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-[#0d0d0d]">
      <PrintControls />

      <div className="flex items-start justify-between border-b-2 pb-4" style={{ borderColor: brand }}>
        <div>
          {biz?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={biz.logo_url as string} alt="" className="mb-2 h-12 object-contain" />
          ) : null}
          <p className="text-xl font-semibold">{biz?.business_name ?? "Your business"}</p>
          <p className="text-sm text-gray-600">
            {[biz?.phone, biz?.email].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold" style={{ color: brand }}>
            QUOTE
          </p>
          <p className="text-sm text-gray-600">{date}</p>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-xs uppercase tracking-wide text-gray-500">For</p>
        <p className="font-medium">{detail.customer}</p>
        {detail.email ? <p className="text-sm text-gray-700">{detail.email}</p> : null}
        {detail.phone ? <p className="text-sm text-gray-700">{detail.phone}</p> : null}
      </div>

      {q?.job_summary ? <p className="mt-5 text-sm">{q.job_summary}</p> : null}

      {lineItems.length > 0 ? (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase tracking-wide text-gray-500">
              <th className="py-2">Labour</th>
              <th className="py-2 text-right">Hours</th>
              <th className="py-2 text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((li, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="py-2">{li.description}</td>
                <td className="py-2 text-right text-gray-600">{li.estimated_hours || ""}</td>
                <td className="py-2 text-right">{li.estimated_cost ? gbp(li.estimated_cost) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {materials.length > 0 ? (
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase tracking-wide text-gray-500">
              <th className="py-2">Materials</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((m, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="py-2">{m.name}</td>
                <td className="py-2 text-right text-gray-600">{m.quantity || ""}</td>
                <td className="py-2 text-right">{m.estimated_cost ? gbp(m.estimated_cost) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <div className="mt-6 flex justify-end border-t-2 pt-3" style={{ borderColor: brand }}>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-gray-500">Total</p>
          <p className="text-2xl font-bold">{gbp(total)}</p>
        </div>
      </div>

      {q?.notes ? <p className="mt-6 border-t pt-3 text-sm text-gray-600">{q.notes}</p> : null}
    </div>
  );
}
