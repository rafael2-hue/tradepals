import { getAuthContext } from "@/lib/auth";
import { listDocuments, listFolders, listLinkTargets } from "@/lib/documents";
import Page from "@/components/dashboard/Page";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import DocumentsLibrary from "@/components/dashboard/DocumentsLibrary";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const [docs, folders, linkTargets] = await Promise.all([
    listDocuments(ctx),
    listFolders(ctx),
    listLinkTargets(ctx),
  ]);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Documents" }]} title="Documents">
      <RealtimeRefresh subs={[{ table: "documents" }, { table: "folders" }]} />
      <DocumentsLibrary docs={docs} folders={folders} linkTargets={linkTargets} electricianId={ctx.userId} />
    </Page>
  );
}
