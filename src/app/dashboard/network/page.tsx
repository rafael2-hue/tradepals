import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NetworkPage() {
  await requireTabAccess("/dashboard/network");
  return (
    <ComingSoon
      title="Network"
      ticket="WEB-33"
      blurb="Pass and receive leads with other tradespeople, set your referral cut, and track what converts."
    />
  );
}
