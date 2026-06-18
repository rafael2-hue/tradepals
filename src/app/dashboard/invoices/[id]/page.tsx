import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getInvoice, INVOICE_STATUS_META } from "@/lib/invoices";
import InvoiceActions from "@/components/dashboard/InvoiceActions";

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
  if (!inv) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/invoices" className="text-[14px] text-brand-600 hover:underline">
          ← Back to invoices
        </Link>
        <p className="mt-6 text-[15px] text-muted">Invoice not found.</p>
      </div>
    );
  }

  const chip = INVOICE_STATUS_META[inv.status];

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <Link href="/dashboard/invoices" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Invoices
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">{inv.customer}</h1>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
            <p className="text-[13px] text-faint">Invoice amount</p>
            <p className="mt-1 text-[34px] font-medium tracking-[-0.02em] text-ink">{gbp(inv.amount)}</p>
            <dl className="mt-4 grid grid-cols-1 gap-2.5 border-t border-line pt-4 sm:grid-cols-3">
              <Field label="Platform fee (2.9%)" value={`− ${gbp(inv.commission, 2)}`} />
              <Field label="Your payout" value={gbp(inv.net, 2)} />
              <Field
                label="Link clicks"
                value={inv.payUrl ? "Pay link active" : "No link yet"}
              />
            </dl>
          </section>

          <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
            <h2 className="text-[15px] font-semibold text-ink">Customer</h2>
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
          <Link href={`/dashboard/jobs/${inv.id}`} className="block text-center text-[13px] text-brand-600 hover:underline">
            View the job
          </Link>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[14px] text-ink">{value}</dd>
    </div>
  );
}
