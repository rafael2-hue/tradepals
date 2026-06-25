import { requireTabAccess } from "@/lib/auth";
import { listAccountStaff, listStaffInvites, getStaffActiveCounts, getStaffPresence } from "@/lib/team";
import TeamManager from "@/components/dashboard/TeamManager";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await requireTabAccess("/dashboard/team");
  const [staff, invites, activeCounts, presence] = await Promise.all([
    listAccountStaff(),
    listStaffInvites(),
    getStaffActiveCounts(),
    getStaffPresence(),
  ]);

  return (
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "Team" }]}
      title="Team"
    >
      <TeamManager staff={staff} invites={invites} activeCounts={activeCounts} presence={presence} />
    </Page>
  );
}
