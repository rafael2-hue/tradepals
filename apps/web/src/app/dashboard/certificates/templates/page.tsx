import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listBlueprints } from "@/lib/cert-templates";
import TemplatesManager from "@/components/dashboard/TemplatesManager";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function CertTemplatesPage() {
  await requireTabAccess("/dashboard/certificates");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const blueprints = await listBlueprints(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Certificates", href: "/dashboard/certificates" }, { label: "Templates" }]}
      title="Certificate templates"
    >
      <div className="max-w-3xl">
        <TemplatesManager blueprints={blueprints} />
      </div>
    </Page>
  );
}
