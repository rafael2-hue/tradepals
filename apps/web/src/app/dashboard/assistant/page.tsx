import { getAuthContext } from "@/lib/auth";
import AssistantPageChat from "@/components/dashboard/AssistantPageChat";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page breadcrumb={[{ label: "Assistant" }]} title="Assistant" scroll={false}>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl overflow-hidden rounded-[18px] border border-line bg-paper">
        <AssistantPageChat />
      </div>
    </Page>
  );
}
