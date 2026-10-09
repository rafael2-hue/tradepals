import { deriveAccess } from "@/lib/access";
import { DEMO_CTX } from "@/lib/demo-data";
import Page from "@/components/dashboard/Page";
import ToolsCatalogView from "@/components/dashboard/ToolsCatalog";

export const dynamic = "force-dynamic";

/** Demo mirror of /dashboard/tools (WEB-325) — the identical catalog. */
export default function DemoToolsPage() {
  const access = deriveAccess(DEMO_CTX);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "More tools" }]} title="More tools">
      <ToolsCatalogView access={access} />
    </Page>
  );
}
