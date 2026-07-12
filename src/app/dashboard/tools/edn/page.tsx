import { getAuthContext } from "@/lib/auth";
import EdnTool from "@/components/dashboard/EdnTool";
import { ToolAssistProvider } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

/** WEB-343 — Electrical Danger Notification (EDN) form tool. */
export default async function EdnPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const nowD = new Date();
  const today = nowD.toISOString().slice(0, 10);
  const now = nowD.toTimeString().slice(0, 5);

  // The tool owns its <Page> so Save-as-PDF / Save actions sit in the header (rule #16).
  return (
    <ToolAssistProvider>
      <EdnTool business={ctx.businessName} contractor={ctx.contactName || ""} today={today} now={now} />
    </ToolAssistProvider>
  );
}
