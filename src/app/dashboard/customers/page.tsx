import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listCustomers } from "@/lib/customers";
import CustomersTable from "@/components/dashboard/CustomersTable";
import CustomersActions from "@/components/dashboard/CustomersActions";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const customers = await listCustomers(ctx);
  const canViewMoney = deriveAccess(ctx).can("view_financials");

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Customers" }]}
      title="Customers"
      create={{ href: "/dashboard/customers/new", label: "New customer" }}
      actions={<CustomersActions customers={customers} canViewMoney={canViewMoney} />}
    >
      <CustomersTable customers={customers} canViewMoney={canViewMoney} />
    </Page>
  );
}
