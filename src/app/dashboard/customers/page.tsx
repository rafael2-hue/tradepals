import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listCustomers } from "@/lib/customers";
import CustomersTable from "@/components/dashboard/CustomersTable";
import PageHeader from "@/components/dashboard/PageHeader";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const customers = await listCustomers(ctx);

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden p-4 sm:gap-5 sm:p-6">
      <PageHeader
        breadcrumb={[{ label: "Workspace" }, { label: "Customers" }]}
        title="Customers"
        create={{ href: "/dashboard/customers/new", label: "New customer" }}
      />
      <div className="min-h-0 flex-1 lg:overflow-y-auto">
        <CustomersTable customers={customers} canViewMoney={deriveAccess(ctx).can("view_financials")} />
      </div>
    </div>
  );
}
