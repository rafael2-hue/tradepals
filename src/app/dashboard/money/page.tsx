import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MoneyPage() {
  await requireTabAccess("/dashboard/money");
  return (
    <ComingSoon
      title="Money & payouts"
      ticket="WEB-36"
      blurb="Stripe Connect payouts, balances and accounting exports — the owner's money oversight view."
    />
  );
}
