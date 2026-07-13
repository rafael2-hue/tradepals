import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listCustomers } from "@/lib/customers";
import CustomersTable from "@/components/dashboard/CustomersTable";
import CustomersActions from "@/components/dashboard/CustomersActions";
import CustomersCreate from "@/components/dashboard/CustomersCreate";
import { CustomersFilterProvider } from "@/components/dashboard/CustomersFilter";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  await requireTabAccess("/dashboard/customers"); // WEB-413 — owner/admin-only
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const customers = await listCustomers(ctx);
  const canViewMoney = deriveAccess(ctx).can("view_financials");

  return (
    <CustomersFilterProvider customers={customers} canViewMoney={canViewMoney}>
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Customers" }]}
        title="Customers"
        actions={
          <>
            <CustomersActions />
            <CustomersCreate />
          </>
        }
      >
        <RealtimeRefresh subs={[{ table: "contacts" }]} />
        <CustomersTable />
      </Page>
    </CustomersFilterProvider>
  );
}
