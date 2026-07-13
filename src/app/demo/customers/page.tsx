import { deriveAccess } from "@/lib/access";
import { DEMO_CTX, DEMO_CUSTOMERS } from "@/lib/demo-data";
import CustomersTable from "@/components/dashboard/CustomersTable";
import CustomersActions from "@/components/dashboard/CustomersActions";
import { CustomersFilterProvider } from "@/components/dashboard/CustomersFilter";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

/** Demo mirror of /dashboard/customers (WEB-325) — real table, fixture rows. */
export default function DemoCustomersPage() {
  const access = deriveAccess(DEMO_CTX);

  return (
    <CustomersFilterProvider customers={DEMO_CUSTOMERS} canViewMoney={access.can("view_financials")}>
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Customers" }]}
        title="Customers"
        actions={<CustomersActions />}
      >
        <CustomersTable />
      </Page>
    </CustomersFilterProvider>
  );
}
