import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import TestsTool from "@/components/dashboard/TestsTool";
import { ToolAssistProvider, ToolAssistButtons } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

export default async function TestsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <ToolAssistProvider>
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Tests" }]}
        title="Tests"
        actions={<ToolAssistButtons />}
      >
        <TestsTool userId={ctx.userId} engineer={ctx.contactName || ""} today={today} />
      </Page>
    </ToolAssistProvider>
  );
}
