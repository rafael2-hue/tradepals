import { getAuthContext, requireTabAccess } from "@/lib/auth";
import NewInvoice from "@/components/dashboard/NewInvoice";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage() {
  await requireTabAccess("/dashboard/invoices");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[{ label: "Tools", href: "/dashboard/tools" }, { label: "New invoice" }]}
      title="New invoice"
    >
      <div className="max-w-3xl">
        <NewInvoice />
      </div>
    </Page>
  );
}
