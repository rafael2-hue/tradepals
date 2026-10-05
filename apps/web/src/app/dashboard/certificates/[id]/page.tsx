import { getAuthContext, requireTabAccess } from "@/lib/auth";
import {
  getCertificate,
  getCertEditFields,
  getSpecialistCertData,
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  certDisplayName,
} from "@/lib/certificates";
import { isSpecialistType } from "@/lib/specialist-certs";
import CertificateEditor from "@/components/dashboard/CertificateEditor";
import SpecialistCertEditor from "@/components/dashboard/SpecialistCertEditor";
import type { CertLinkJob } from "@/components/dashboard/CertCustomerLinkCard";
import { listJobs } from "@/lib/jobs";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import PageHeader from "@/components/dashboard/PageHeader";
import { HeaderSlotProvider, HeaderSlotTarget } from "@/components/dashboard/HeaderSlot";
import type { Crumb } from "@/components/dashboard/Breadcrumb";

export const dynamic = "force-dynamic";

export default async function CertificateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTabAccess("/dashboard/certificates");
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [cert, editFields, allJobs] = await Promise.all([
    getCertificate(ctx, id),
    getCertEditFields(ctx, id),
    listJobs(ctx),
  ]);

  // WEB-351 — a lightweight job list for the "Link to job / customer" picker.
  const jobOptions: CertLinkJob[] = allJobs.map((jb) => {
    const hint = jb.address?.trim() || jb.jobSummary?.trim() || "";
    return { id: jb.id, label: hint ? `${jb.customer} — ${hint}` : jb.customer };
  });

  if (!cert) {
    return (
      <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
        <PageHeader
          breadcrumb={[
            { label: "Workspace" },
            { label: "Tools", href: "/dashboard/tools" },
            { label: "Certificates", href: "/dashboard/certificates" },
          ]}
          title="Certificate"
        />
        <p className="pt-6 text-[13px] text-muted">Certificate not found, or you don&apos;t have access to it.</p>
      </div>
    );
  }

  const typeChip = CERT_TYPE_META[cert.type];
  const statusChip = CERT_STATUS_META[cert.status];
  const outcomeChip = cert.outcome ? CERT_OUTCOME_META[cert.outcome] : null;
  // WEB-435 — the cert's display name everywhere is `{certificate_number} – {type label}`.
  const title = certDisplayName(cert.certificateNumber, cert.type);

  // Breadcrumb IS the page identifier (CLAUDE.md #9) — no H1. The type label is the
  // leaf crumb; the record's human name sits inside the main column.
  const breadcrumb: Crumb[] = [
    { label: "Workspace" },
    { label: "Tools", href: "/dashboard/tools" },
    { label: "Certificates", href: "/dashboard/certificates" },
    { label: typeChip.label },
  ];

  const header = (
    <PageHeader
      breadcrumb={breadcrumb}
      title={title}
      titleAccessory={
        <div className="flex items-center gap-2">
          <StatusBadge {...statusChip} />
          {outcomeChip ? <StatusBadge {...outcomeChip} /> : null}
        </div>
      }
      actions={
        // WEB-428 — the editor's four actions (Autofill / Photo / Save / Download) portal
        // into here (pinned header). WEB-432 removed the open-details toggle from certs.
        <HeaderSlotTarget />
      }
    />
  );

  const clientLine = cert.clientName || cert.installationAddress || null;
  const identity = (
    <div className="space-y-1">
      <span className="block text-[20px] font-semibold tracking-[-0.01em] text-ink">{clientLine || title}</span>
      <p className="text-[13px] text-muted">
        {typeChip.full} · {title}
      </p>
    </div>
  );

  // WEB-298 — specialist certs (PAT / fire alarm / emergency lighting / EV) use the
  // spec-driven editor + type_data instead of the EICR-shaped sections. WEB-432 — no
  // right rail on cert pages: the form spans the full canvas width.
  if (isSpecialistType(cert.type)) {
    const typeData = await getSpecialistCertData(ctx, id);
    return (
      <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
        <HeaderSlotProvider>
          {header}
          {/* WEB-432 — full-width form, no right rail. */}
          <div className="min-w-0 flex-1 space-y-5 overflow-y-auto pt-4">
            {identity}
            {editFields ? (
              <SpecialistCertEditor
                key={cert.jobId ?? "nolink"}
                id={cert.id}
                type={cert.type}
                header={editFields}
                typeData={typeData}
                jobs={jobOptions}
                linkedJobId={cert.jobId}
              />
            ) : null}
          </div>
        </HeaderSlotProvider>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <HeaderSlotProvider>
        {header}
        {/* WEB-432 — full-width form, no right rail. */}
        <div className="min-w-0 flex-1 space-y-10 overflow-y-auto pt-6">
          {identity}
          {editFields ? (
            <CertificateEditor
              key={cert.jobId ?? "nolink"}
              id={cert.id}
              type={cert.type}
              seed={editFields}
              jobs={jobOptions}
              linkedJobId={cert.jobId}
            />
          ) : null}

        </div>
      </HeaderSlotProvider>
    </div>
  );
}
