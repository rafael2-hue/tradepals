import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import TestsTool from "@/components/dashboard/TestsTool";

export const dynamic = "force-dynamic";

export default async function TestsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Tests" }]}
      title="Tests"
    >
      <TestsTool userId={ctx.userId} engineer={ctx.contactName || ""} today={today} />
    </Page>
  );
}
