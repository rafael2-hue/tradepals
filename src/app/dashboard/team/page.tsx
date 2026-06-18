import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await requireTabAccess("/dashboard/team");
  return (
    <ComingSoon
      title="Team"
      ticket="WEB-35"
      blurb="Invite and manage staff, set roles & permissions, dispatch jobs, and see live staff location — where the Small Team → Enterprise tiers are run from."
    />
  );
}
