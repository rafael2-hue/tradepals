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
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Integrations</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Connect your accounting software so paid invoices flow straight into your books.
        </p>
      </header>

      <IntegrationsManager connections={connections} />
    </div>
  );
}
