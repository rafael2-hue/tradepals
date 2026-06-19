import Link from "next/link";
import { Plus } from "lucide-react";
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
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Invoices</h1>
          <p className="mt-1.5 text-[15px] text-muted">Create, send and track payment across the account.</p>
        </div>
        <Link
          href="/dashboard/invoices/new"
          className="inline-flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600"
        >
          <Plus className="h-4 w-4" /> New invoice
        </Link>
      </header>

      <InvoicesTable rows={rows} />
    </div>
  );
}
