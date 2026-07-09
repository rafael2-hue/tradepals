import { getAuthContext } from "@/lib/auth";
import { listLinkTargets } from "@/lib/documents";
import Page from "@/components/dashboard/Page";
import ServiceReportTool from "@/components/dashboard/ServiceReportTool";

export const dynamic = "force-dynamic";

export default async function ServiceReportPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);
  const targets = await listLinkTargets(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Service report" }]}
      title="Service report"
    >
      <ServiceReportTool
        userId={ctx.userId}
        business={ctx.businessName}
        engineer={ctx.contactName || ""}
        today={today}
        targets={targets}
      />
    </Page>
  );
}
