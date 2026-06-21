import { getAuthContext } from "@/lib/auth";
import CustomerForm from "@/components/dashboard/CustomerForm";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function NewCustomerPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Customers", href: "/dashboard/customers" }, { label: "New customer" }]}
      title="New customer"
    >
      <div className="max-w-2xl">
        <CustomerForm />
      </div>
    </Page>
  );
}
