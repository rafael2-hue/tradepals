import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import RamsTool from "@/components/dashboard/RamsTool";

export const dynamic = "force-dynamic";

export default async function RamsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "RAMS" }]}
      title="RAMS"
    >
      <RamsTool business={ctx.businessName} preparedBy={ctx.contactName || ""} today={today} />
    </Page>
  );
}
