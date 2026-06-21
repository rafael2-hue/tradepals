import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listIntegrations } from "@/lib/integrations";
import IntegrationsManager from "@/components/dashboard/IntegrationsManager";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  await requireTabAccess("/dashboard/integrations");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const connections = await listIntegrations(ctx);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
<IntegrationsManager connections={connections} />
    </div>
  );
}
