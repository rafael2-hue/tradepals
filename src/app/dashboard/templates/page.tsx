import { getAuthContext } from "@/lib/auth";
import { listTemplates } from "@/lib/templates";
import Page from "@/components/dashboard/Page";
import TemplatesView from "@/components/dashboard/TemplatesView";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const templates = await listTemplates();

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Templates" }]} title="Templates">
      <TemplatesView templates={templates} />
    </Page>
  );
}
