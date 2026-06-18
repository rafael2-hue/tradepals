import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listInvoices } from "@/lib/invoices";
import InvoicesTable from "@/components/dashboard/InvoicesTable";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  await requireTabAccess("/dashboard/invoices");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const rows = await listInvoices(ctx);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Invoices</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Track payment and the flat 2.9% commission. Send invoices from the app for now — web send
          is coming next.
        </p>
      </header>

      <InvoicesTable rows={rows} />
    </div>
  );
}
