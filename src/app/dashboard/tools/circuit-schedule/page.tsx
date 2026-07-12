import { getAuthContext } from "@/lib/auth";
import CircuitScheduleTool from "@/components/dashboard/CircuitScheduleTool";
import { ToolAssistProvider } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

/** WEB-344 — Consumer-unit / Distribution-board circuit schedule (door legend). */
export default async function CircuitSchedulePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  // The tool owns its <Page> so Save-as-PDF / Save sit in the header (rule #16).
  return (
    <ToolAssistProvider>
      <CircuitScheduleTool
        userId={ctx.userId}
        business={ctx.businessName}
        preparedBy={ctx.contactName || ""}
        today={today}
      />
    </ToolAssistProvider>
  );
}
