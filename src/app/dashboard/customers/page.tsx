import Link from "next/link";
import { Plus } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listCustomers } from "@/lib/customers";
import CustomersTable from "@/components/dashboard/CustomersTable";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const customers = await listCustomers(ctx);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5 lg:h-[100dvh] lg:gap-5 lg:overflow-hidden lg:p-6">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Customers</h1>
          <p className="mt-1.5 text-[15px] text-muted">Your CRM — added customers plus everyone you&apos;ve quoted, with full history.</p>
        </div>
        <Link
          href="/dashboard/customers/new"
          className="inline-flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600"
        >
          <Plus className="h-4 w-4" /> Add customer
        </Link>
      </header>

      <div className="min-h-0 flex-1 lg:overflow-y-auto">
        <CustomersTable customers={customers} canViewMoney={deriveAccess(ctx).can("view_financials")} />
      </div>
    </div>
  );
}
