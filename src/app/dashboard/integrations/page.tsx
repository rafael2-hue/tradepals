import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listIntegrations } from "@/lib/integrations";
import IntegrationsManager from "@/components/dashboard/IntegrationsManager";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  await requireTabAccess("/dashboard/integrations");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const connections = await listIntegrations(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "Integrations" }]}
      title="Integrations"
    >
      <IntegrationsManager connections={connections} />
    </Page>
  );
}
