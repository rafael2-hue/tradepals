import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { getQuote, QUOTE_STAGE_META } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import QuoteEditor from "@/components/dashboard/QuoteEditor";
import QuoteSend from "@/components/dashboard/QuoteSend";

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}

function totalLabel(q: Quote): string {
  const lo = q.total_estimate_low ?? 0;
  const hi = q.total_estimate_high ?? lo;
  return lo && hi && lo !== hi ? `${gbp(lo)} – ${gbp(hi)}` : gbp(hi || lo);
}

function QuoteCard({ title, q }: { title: string; q: Quote }) {
  const lineItems = q.line_items ?? [];
  const materials = q.materials ?? [];
  return (
    <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <span className="text-[15px] font-medium text-ink">{totalLabel(q)}</span>
      </div>
      {q.job_summary ? <p className="mt-2 text-[14px] text-muted">{q.job_summary}</p> : null}

      {lineItems.length > 0 ? (
        <div className="mt-4">
          <p className="text-[12px] uppercase tracking-wide text-faint">Labour</p>
          <table className="mt-1.5 w-full text-left">
            <tbody>
              {lineItems.map((li, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="py-2 text-[14px] text-ink">{li.description}</td>
                  <td className="py-2 text-right text-[13px] text-faint">{li.estimated_hours ? `${li.estimated_hours}h` : ""}</td>
                  <td className="py-2 pl-3 text-right text-[14px] text-ink">{li.estimated_cost ? gbp(li.estimated_cost) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {materials.length > 0 ? (
        <div className="mt-4">
          <p className="text-[12px] uppercase tracking-wide text-faint">Materials</p>
          <table className="mt-1.5 w-full text-left">
            <tbody>
              {materials.map((m, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="py-2 text-[14px] text-ink">{m.name}</td>
                  <td className="py-2 text-right text-[13px] text-faint">{m.quantity ? `×${m.quantity}` : ""}</td>
                  <td className="py-2 pl-3 text-right text-[14px] text-ink">{m.estimated_cost ? gbp(m.estimated_cost) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {q.notes ? <p className="mt-4 border-t border-line pt-3 text-[13px] text-muted">{q.notes}</p> : null}
    </section>
  );
}

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const detail = await getQuote(ctx, id);
  if (!detail) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/quotes" className="text-[14px] text-brand-600 hover:underline">← Back to quotes</Link>
        <p className="mt-6 text-[15px] text-muted">Quote not found.</p>
      </div>
    );
  }

  const chip = QUOTE_STAGE_META[detail.stage];

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
      <Link href="/dashboard/quotes" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Quotes
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">{detail.customer}</h1>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
        {detail.invoiced ? <span className="rounded-full bg-green-50 px-2.5 py-1 text-[12px] font-medium text-green-700">Invoiced</span> : null}
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <QuoteEditor jobId={detail.id} seed={detail.official ?? detail.estimate ?? null} />
          {detail.official ? <QuoteCard title="Official quote" q={detail.official} /> : null}
          {detail.estimate ? (
            <QuoteCard title={detail.official ? "Original estimate" : "Estimate"} q={detail.estimate} />
          ) : null}
          {!detail.official && !detail.estimate ? (
            <p className="text-[15px] text-muted">No quote details on this job.</p>
          ) : null}
        </div>

        <div className="space-y-5">
          <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
            <h2 className="text-[15px] font-semibold text-ink">Customer</h2>
            <dl className="mt-3 space-y-2">
              <div><dt className="text-[12px] text-faint">Email</dt><dd className="text-[14px] text-ink">{detail.email || "—"}</dd></div>
              <div><dt className="text-[12px] text-faint">Phone</dt><dd className="text-[14px] text-ink">{detail.phone || "—"}</dd></div>
            </dl>
          </section>
          <div className="flex flex-col gap-2">
            <QuoteSend jobId={detail.id} hasEmail={!!detail.email} />
            <Link href={`/dashboard/jobs/${detail.id}`} className="flex h-[44px] items-center justify-center rounded-full border border-line text-[14px] font-medium text-ink hover:bg-canvas">
              View the job
            </Link>
            <Link
              href={detail.invoiced ? `/dashboard/invoices/${detail.id}` : "/dashboard/invoices"}
              className="flex h-[44px] items-center justify-center rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600"
            >
              {detail.invoiced ? "View invoice" : "Convert to invoice"}
            </Link>
            <a
              href={`/pdf/quote/${detail.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[44px] items-center justify-center rounded-full border border-line text-[14px] font-medium text-ink hover:bg-canvas"
            >
              Download PDF
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
