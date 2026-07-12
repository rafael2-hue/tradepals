import { getAuthContext } from "@/lib/auth";
import { listLinkTargets } from "@/lib/documents";
import { ToolAssistProvider } from "@/components/dashboard/ToolAssist";
import ServiceReportTool from "@/components/dashboard/ServiceReportTool";

export const dynamic = "force-dynamic";

export default async function ServiceReportPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);
  const targets = await listLinkTargets(ctx);

  // The tool component owns its <Page> so the Save/Export actions can live in the
  // header cluster alongside the voice/AI buttons (rule #16 · WEB-377).
  return (
    <ToolAssistProvider>
      <ServiceReportTool
        userId={ctx.userId}
        business={ctx.businessName}
        engineer={ctx.contactName || ""}
        today={today}
        targets={targets}
      />
    </ToolAssistProvider>
  );
}
