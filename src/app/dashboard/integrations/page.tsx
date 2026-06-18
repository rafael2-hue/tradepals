import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  await requireTabAccess("/dashboard/integrations");
  return (
    <ComingSoon
      title="Integrations"
      ticket="WEB-33"
      blurb="Connect Xero, QuickBooks and FreeAgent so paid invoices flow straight into your accounts."
    />
  );
}
