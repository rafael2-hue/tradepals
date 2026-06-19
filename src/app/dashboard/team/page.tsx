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
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Team</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Invite staff, set what each member can access, and manage your roster. Job dispatch and live location are
          coming next.
        </p>
      </header>

      <TeamManager staff={staff} invites={invites} activeCounts={activeCounts} />
    </div>
  );
}
