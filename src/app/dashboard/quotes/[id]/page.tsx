import Link from "next/link";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getQuote, QUOTE_STAGE_META } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import QuoteEditor from "@/components/dashboard/QuoteEditor";
import QuoteSend from "@/components/dashboard/QuoteSend";
import RecordLinks from "@/components/dashboard/RecordLinks";
import { getJobLinks } from "@/lib/record-links";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import Page from "@/components/dashboard/Page";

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
    <section className="rounded-[18px] border border-line bg-paper p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
        <span className="text-[13px] font-medium text-ink">{totalLabel(q)}</span>
      </div>
      {q.job_summary ? <p className="mt-2 text-[13px] text-muted">{q.job_summary}</p> : null}

      {lineItems.length > 0 ? (
        <div className="mt-4">
          <p className="text-[12px] text-faint">Labour</p>
          <table className="mt-1.5 w-full text-left">
            <tbody>
              {lineItems.map((li, i) => (
                <tr key={i} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                  <td className="py-2 text-[13px] text-ink">{li.description}</td>
                  <td className="py-2 text-right text-[13px] text-faint">{li.estimated_hours ? `${li.estimated_hours}h` : ""}</td>
                  <td className="py-2 pl-3 text-right text-[13px] text-ink">{li.estimated_cost ? gbp(li.estimated_cost) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {materials.length > 0 ? (
        <div className="mt-4">
          <p className="text-[12px] text-faint">Materials</p>
          <table className="mt-1.5 w-full text-left">
            <tbody>
              {materials.map((m, i) => (
                <tr key={i} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                  <td className="py-2 text-[13px] text-ink">{m.name}</td>
                  <td className="py-2 text-right text-[13px] text-faint">{m.quantity ? `×${m.quantity}` : ""}</td>
                  <td className="py-2 pl-3 text-right text-[13px] text-ink">{m.estimated_cost ? gbp(m.estimated_cost) : "—"}</td>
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
  await requireTabAccess("/dashboard/quotes"); // WEB-413 — quotes reveal money → create_quotes
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const detail = await getQuote(ctx, id);
  const links = await getJobLinks(id);
  if (!detail) {
    return (
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Quotes", href: "/dashboard/quotes" }]}
        title="Quote"
      >
        <p className="text-[13px] text-muted">Quote not found.</p>
      </Page>
    );
  }

  const chip = QUOTE_STAGE_META[detail.stage];

  return (
    <Page
      breadcrumb={[
        { label: "Workspace" },
        { label: "Tools", href: "/dashboard/tools" },
        { label: "Quotes", href: "/dashboard/quotes" },
        { label: detail.customer },
      ]}
      title={detail.customer}
      titleAccessory={
        <span className="flex items-center gap-2">
          <StatusBadge {...chip} />
          {detail.invoiced ? <StatusBadge kind="done" label="Invoiced" /> : null}
        </span>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <QuoteEditor jobId={detail.id} seed={detail.official ?? detail.estimate ?? null} />
          {detail.official ? <QuoteCard title="Official quote" q={detail.official} /> : null}
          {detail.estimate ? (
            <QuoteCard title={detail.official ? "Original estimate" : "Estimate"} q={detail.estimate} />
          ) : null}
          {!detail.official && !detail.estimate ? (
            <p className="text-[13px] text-muted">No quote details on this job.</p>
          ) : null}
        </div>

        <div className="space-y-5">
          <section className="rounded-[18px] border border-line bg-paper p-5">
            <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
            <dl className="mt-3 space-y-2">
              <div><dt className="text-[12px] text-faint">Email</dt><dd className="text-[13px] text-ink">{detail.email || "—"}</dd></div>
              <div><dt className="text-[12px] text-faint">Phone</dt><dd className="text-[13px] text-ink">{detail.phone || "—"}</dd></div>
            </dl>
          </section>
          {/* Send is the single onyx primary (#13). The forward-workflow + utility
              actions are white utility buttons — blue is money-only, so "Convert to
              invoice" (a create/nav action, not a payment) is NOT blue (WEB-360). */}
          <div className="flex flex-col gap-2">
            <QuoteSend jobId={detail.id} hasEmail={!!detail.email} />
            <Link
              href={detail.invoiced ? `/dashboard/invoices/${detail.id}` : "/dashboard/invoices"}
              className="flex h-[44px] items-center justify-center rounded-full border border-line bg-paper text-[13px] font-medium text-ink shadow-button hover:bg-canvas"
            >
              {detail.invoiced ? "View invoice" : "Convert to invoice"}
            </Link>
            <Link
              href={`/dashboard/jobs/${detail.id}`}
              className="flex h-[44px] items-center justify-center rounded-full border border-line bg-paper text-[13px] font-medium text-ink shadow-button hover:bg-canvas"
            >
              View the job
            </Link>
            <a
              href={`/pdf/quote/${detail.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[44px] items-center justify-center rounded-full border border-line bg-paper text-[13px] font-medium text-ink shadow-button hover:bg-canvas"
            >
              Download PDF
            </a>
          </div>
          {links ? <RecordLinks links={links} exclude={["quote", "job", "invoice"]} /> : null}
        </div>
      </div>
    </Page>
  );
}
