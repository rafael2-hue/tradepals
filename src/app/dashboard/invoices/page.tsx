import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  await requireTabAccess("/dashboard/invoices");
  return (
    <ComingSoon
      title="Invoices"
      ticket="WEB-36"
      blurb="Sent, paid and overdue invoices with the flat 2.9% commission — the full money trail for the account."
    />
  );
}
