import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getInvoice, INVOICE_STATUS_META } from "@/lib/invoices";
import { getJobLinks } from "@/lib/record-links";
import InvoiceActions from "@/components/dashboard/InvoiceActions";
import RecordLinks from "@/components/dashboard/RecordLinks";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

function gbp(n: number, dp = 0): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: dp,
    minimumFractionDigits: dp,
  }).format(n);
}

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTabAccess("/dashboard/invoices");
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const inv = await getInvoice(ctx, id);
  const links = await getJobLinks(id);
  if (!inv) {
    return (
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Invoices", href: "/dashboard/invoices" }]}
        title="Invoice"
      >
        <p className="text-[13px] text-muted">Invoice not found.</p>
      </Page>
    );
  }

  const chip = INVOICE_STATUS_META[inv.status];

  return (
    <Page
      breadcrumb={[
        { label: "Workspace" },
        { label: "More tools", href: "/dashboard/tools" },
        { label: "Invoices", href: "/dashboard/invoices" },
        { label: inv.customer },
      ]}
      title={inv.customer}
      titleAccessory={<StatusBadge {...chip} />}
    >
      {/* Straight on the canvas, no boxes (simplicity first, founder, 9 Oct 2026). */}
      <div className="grid gap-10 lg:grid-cols-3">
        <div className="space-y-9 lg:col-span-2">
          <section>
            <p className="text-[13px] text-faint">Invoice amount</p>
            <p className="mt-1 text-[24px] font-medium tracking-[-0.02em] text-ink">{gbp(inv.amount)}</p>
            <p className="mt-1 text-[13px] text-faint">{inv.payUrl ? "Pay link active" : "No pay link yet"}</p>
          </section>

          <section>
            <h2 className="text-[13px] font-semibold text-ink">Customer</h2>
            <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Field label="Name" value={inv.customer} />
              <Field label="Email" value={inv.email || "—"} />
              <Field label="Phone" value={inv.phone || "—"} />
              <Field
                label="Sent / paid"
                value={
                  (inv.sentAt ? new Date(inv.sentAt).toLocaleDateString("en-GB") : "—") +
                  (inv.paidAt ? ` → ${new Date(inv.paidAt).toLocaleDateString("en-GB")}` : "")
                }
              />
            </dl>
          </section>
        </div>

        <div className="space-y-8">
          <InvoiceActions jobId={inv.id} payUrl={inv.payUrl} status={inv.status} />
          <a
            href={`/dashboard/invoices/${inv.id}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className="-ml-2 inline-flex rounded-full px-2 py-1 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            Download invoice PDF
          </a>
          {links ? <RecordLinks links={links} exclude={["invoice"]} /> : null}
        </div>
      </div>
    </Page>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[13px] text-ink">{value}</dd>
    </div>
  );
}
