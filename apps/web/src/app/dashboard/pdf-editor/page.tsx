import { getAuthContext } from "@/lib/auth";
import { listDocuments } from "@/lib/documents";
import Page from "@/components/dashboard/Page";
import PdfEditorClient from "./PdfEditorClient";

export const dynamic = "force-dynamic";

/** PDF editor (WEB-131). Import (device or Document Folder), edit, save back / export. */
export default async function PdfEditorPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const docs = await listDocuments(ctx);

  return (
    <Page breadcrumb={[{ label: "More tools", href: "/dashboard/tools" }, { label: "PDF editor" }]} title="PDF editor">
      <PdfEditorClient userId={ctx.userId} docs={docs} />
    </Page>
  );
}
