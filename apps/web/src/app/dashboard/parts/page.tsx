import { getAuthContext, requireTabAccess } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import PartsPanel from "@/components/dashboard/PartsPanel";

export const dynamic = "force-dynamic";

/**
 * Part Ordering — Workspace page (WEB-486, phase 1, FRONT-END PREVIEW).
 *
 * Mirrors the Certificates page shape: gated by requireTabAccess against the nav entry,
 * one canvas, breadcrumb PageHeader (rule #9). The whole ordering flow lives in the
 * shared <PartsPanel>, which is placeholder-only for now (see the banner in the panel).
 */
export default async function PartsPage() {
  await requireTabAccess("/dashboard/parts");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Parts" }]} title="Parts">
      <PartsPanel scope="workspace" />
    </Page>
  );
}
