import { getAuthContext, requireTabAccess } from "@/lib/auth";
import {
  getCertificate,
  getCertEditFields,
  getSpecialistCertData,
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  OBSERVATION_CODE_META,
  certDisplayName,
  type CertObservation,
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

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[13px] text-ink">{value || "—"}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] border border-line bg-paper p-5">
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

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
            { label: "More tools", href: "/dashboard/tools" },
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
    { label: "More tools", href: "/dashboard/tools" },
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
      <span className="block text-[16px] font-medium tracking-[-0.01em] text-ink">{title}</span>
      <p className="text-[13px] text-muted">
        {typeChip.full}
        {clientLine ? ` · ${clientLine}` : ""}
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
          <div className="-mx-4 min-w-0 flex-1 space-y-5 overflow-y-auto px-4 pt-4 sm:mx-0 sm:px-0">
            {identity}
            {editFields ? (
              <SpecialistCertEditor
                key={cert.jobId ?? "nolink"}
                id={cert.id}
                type={cert.type}
                header={editFields}
                typeData={typeData}
                signature={cert.signature}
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
        <div className="-mx-4 min-w-0 flex-1 space-y-5 overflow-y-auto px-4 pt-4 sm:mx-0 sm:px-0">
          {identity}
          {editFields ? (
            <CertificateEditor
              key={cert.jobId ?? "nolink"}
              id={cert.id}
              certType={cert.type}
              seed={editFields}
              signature={cert.signature}
              jobs={jobOptions}
              linkedJobId={cert.jobId}
            />
          ) : null}

          <Section title="Installation">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Field label="Client" value={cert.clientName} />
              <Field label="Installation address" value={cert.installationAddress} />
              <Field label="Description" value={cert.installationDescription} />
              <Field label="Client address" value={cert.clientAddress} />
            </dl>
          </Section>

          <Section title="Supply & earthing">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Field label="Supply type" value={cert.supplyType} />
              <Field label="Earthing arrangement" value={cert.earthingType} />
              <Field label="Circuits recorded" value={String(cert.circuitCount)} />
              <Field label="Contractor" value={cert.contractorName} />
            </dl>
          </Section>

          <Section title={`Observations (${cert.observations.length})`}>
            {cert.observations.length === 0 ? (
              <p className="text-[13px] text-muted">No observations recorded.</p>
            ) : (
              <ul className="space-y-2.5">
                {cert.observations.map((o: CertObservation, i: number) => {
                  const codeTone = o.code ? OBSERVATION_CODE_META[o.code]?.tone : undefined;
                  return (
                    <li key={i} className="flex gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
                      {o.code ? (
                        <span
                          className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            codeTone ?? "bg-canvas text-muted"
                          }`}
                        >
                          {o.code}
                        </span>
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-[13px] text-ink">{o.description || "—"}</p>
                        {o.location ? <p className="text-[13px] text-faint">{o.location}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          {cert.overallComments ? (
            <Section title="Overall comments">
              <p className="text-[13px] text-muted">{cert.overallComments}</p>
            </Section>
          ) : null}
        </div>
      </HeaderSlotProvider>
    </div>
  );
}
