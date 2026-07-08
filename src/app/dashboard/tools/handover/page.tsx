import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import HandoverTool from "@/components/dashboard/HandoverTool";
import { listCertificates } from "@/lib/certificates";
import { listDocuments, listLinkTargets } from "@/lib/documents";
import { CERT_TYPE_META } from "@/lib/certificates-types";

export const dynamic = "force-dynamic";

/** WEB-345 — client Handover / O&M pack builder. Assembles the account's
 *  completed certificates + saved test-result / RAMS files into one branded PDF. */
export default async function HandoverPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);

  const [certRows, docItems, targets] = await Promise.all([
    listCertificates(ctx),
    listDocuments(ctx),
    listLinkTargets(ctx),
  ]);

  const certs = certRows.map((c) => ({
    id: c.id,
    label: CERT_TYPE_META[c.type].label,
    client: c.client,
    address: c.address,
    status: c.status,
    jobId: c.jobId,
    date: c.inspectionDate,
  }));

  const documents = docItems.map((d) => ({
    id: d.id,
    name: d.name,
    kind: d.kind,
    mime: d.mime,
    jobLinkIds: d.links.filter((l) => l.type === "job").map((l) => l.id),
    customerLinkIds: d.links.filter((l) => l.type === "customer").map((l) => l.id),
  }));

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Handover pack" }]}
      title="Handover pack"
    >
      <HandoverTool
        certs={certs}
        documents={documents}
        customers={targets.customers}
        jobs={targets.jobs}
        today={today}
        preparedBy={ctx.contactName || ctx.businessName}
      />
    </Page>
  );
}
