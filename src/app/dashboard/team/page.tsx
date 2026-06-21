import { requireTabAccess } from "@/lib/auth";
import { listAccountStaff, listStaffInvites, getStaffActiveCounts } from "@/lib/team";
import TeamManager from "@/components/dashboard/TeamManager";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await requireTabAccess("/dashboard/team");
  const [staff, invites, activeCounts] = await Promise.all([
    listAccountStaff(),
    listStaffInvites(),
    getStaffActiveCounts(),
  ]);

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
<TeamManager staff={staff} invites={invites} activeCounts={activeCounts} />
    </div>
  );
}
