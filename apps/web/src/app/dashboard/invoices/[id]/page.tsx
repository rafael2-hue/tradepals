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
        breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Invoices", href: "/dashboard/invoices" }]}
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
        { label: "Tools", href: "/dashboard/tools" },
        { label: "Invoices", href: "/dashboard/invoices" },
        { label: inv.customer },
      ]}
      title={inv.customer}
      titleAccessory={<StatusBadge {...chip} />}
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <section className="rounded-[18px] border border-line bg-paper p-5">
            <p className="text-[13px] text-faint">Invoice amount</p>
            <p className="mt-1 text-[24px] font-medium tracking-[-0.02em] text-ink">{gbp(inv.amount)}</p>
            <dl className="mt-4 grid grid-cols-1 gap-2.5 border-t border-line pt-4">
              <Field label="Pay link" value={inv.payUrl ? "Pay link active" : "No link yet"} />
            </dl>
          </section>

          <section className="rounded-[18px] border border-line bg-paper p-5">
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

        <div className="space-y-5">
          <InvoiceActions jobId={inv.id} payUrl={inv.payUrl} status={inv.status} />
          <a
            href={`/dashboard/invoices/${inv.id}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-lg border border-line bg-paper px-4 py-2 text-center text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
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
