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
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Customers</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Everyone you&apos;ve quoted, with their full history. Built from your jobs.
        </p>
      </header>

      <CustomersTable customers={customers} canViewMoney={deriveAccess(ctx).can("view_financials")} />
    </div>
  );
}
