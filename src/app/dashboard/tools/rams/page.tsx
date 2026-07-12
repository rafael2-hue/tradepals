import { getAuthContext } from "@/lib/auth";
import RamsTool from "@/components/dashboard/RamsTool";
import { ToolAssistProvider } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

export default async function RamsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  // The tool owns its <Page> so "Save as PDF" sits in the header cluster (rule #16).
  return (
    <ToolAssistProvider>
      <RamsTool business={ctx.businessName} preparedBy={ctx.contactName || ""} today={today} />
    </ToolAssistProvider>
  );
}
