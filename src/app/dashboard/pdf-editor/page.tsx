import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import PdfEditorClient from "./PdfEditorClient";

export const dynamic = "force-dynamic";

/** PDF editor (WEB-132 spike → WEB-131). Import a PDF, add text + signatures, export. */
export default async function PdfEditorPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page breadcrumb={[{ label: "Tools", href: "/dashboard/tools" }, { label: "PDF editor" }]} title="PDF editor">
      <PdfEditorClient />
    </Page>
  );
}
