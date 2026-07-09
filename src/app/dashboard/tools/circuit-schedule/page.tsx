import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import CircuitScheduleTool from "@/components/dashboard/CircuitScheduleTool";

export const dynamic = "force-dynamic";

/** WEB-344 — Consumer-unit / Distribution-board circuit schedule (door legend). */
export default async function CircuitSchedulePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Circuit schedule" }]}
      title="Circuit schedule"
    >
      <CircuitScheduleTool
        userId={ctx.userId}
        business={ctx.businessName}
        preparedBy={ctx.contactName || ""}
        today={today}
      />
    </Page>
  );
}
