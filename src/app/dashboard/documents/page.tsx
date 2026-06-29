import { getAuthContext } from "@/lib/auth";
import { listDocuments, listFolders } from "@/lib/documents";
import Page from "@/components/dashboard/Page";
import DocumentsLibrary from "@/components/dashboard/DocumentsLibrary";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const [docs, folders] = await Promise.all([listDocuments(ctx), listFolders(ctx)]);

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Documents" }]} title="Documents">
      <DocumentsLibrary docs={docs} folders={folders} electricianId={ctx.userId} />
    </Page>
  );
}
