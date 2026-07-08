import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import EdnTool from "@/components/dashboard/EdnTool";

export const dynamic = "force-dynamic";

/** WEB-343 — Electrical Danger Notification (EDN) form tool. */
export default async function EdnPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const nowD = new Date();
  const today = nowD.toISOString().slice(0, 10);
  const now = nowD.toTimeString().slice(0, 5);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Danger notification" }]}
      title="Danger notification"
    >
      <EdnTool business={ctx.businessName} contractor={ctx.contactName || ""} today={today} now={now} />
    </Page>
  );
}
