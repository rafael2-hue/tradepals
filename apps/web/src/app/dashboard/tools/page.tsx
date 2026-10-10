import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import Page from "@/components/dashboard/Page";
import ToolsCatalogView from "@/components/dashboard/ToolsCatalog";

export const dynamic = "force-dynamic";

/**
 * More tools (WEB-99 · WEB-296 · WEB-309) — the electrician's toolbox, grouped into
 * categories. The list itself lives in ToolsCatalog, shared with the public demo.
 * WEB-413: money tools (Quote / Invoice) follow their capabilities, certificates
 * `use_certificates`; everything else is the employee-safe field layer.
 */
export default async function ToolsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "More tools" }]} title="More tools">
      <ToolsCatalogView access={deriveAccess(ctx)} />
    </Page>
  );
}
