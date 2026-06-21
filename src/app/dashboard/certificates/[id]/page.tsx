import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import {
  getCertificate,
  getCertEditFields,
  CERT_TYPE_META,
  CERT_STATUS_META,
  CERT_OUTCOME_META,
  OBSERVATION_CODE_META,
  type CertObservation,
} from "@/lib/certificates";
import CertificateEditor from "@/components/dashboard/CertificateEditor";

export const dynamic = "force-dynamic";

function fullDate(s: string | null): string {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—";
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[14px] text-ink">{value || "—"}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default async function CertificateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTabAccess("/dashboard/certificates");
  const { id } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [cert, editFields] = await Promise.all([getCertificate(ctx, id), getCertEditFields(ctx, id)]);
  if (!cert) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/certificates" className="text-[14px] text-brand-600 hover:underline">
          ← Back to certificates
        </Link>
        <p className="mt-6 text-[15px] text-muted">Certificate not found.</p>
      </div>
    );
  }

  const typeChip = CERT_TYPE_META[cert.type];
  const statusChip = CERT_STATUS_META[cert.status];
  const outcomeChip = cert.outcome ? CERT_OUTCOME_META[cert.outcome] : null;
  const title = cert.clientName || cert.installationAddress || "Certificate";

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
      <Link
        href="/dashboard/certificates"
        className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Certificates
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">{title}</h1>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${typeChip.tone}`}>{typeChip.label}</span>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${statusChip.tone}`}>{statusChip.label}</span>
        {outcomeChip ? (
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${outcomeChip.tone}`}>
            {outcomeChip.label}
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 text-[14px] text-muted">{typeChip.full}</p>

      <div className="mt-7 grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {editFields ? <CertificateEditor id={cert.id} seed={editFields} /> : null}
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
              <p className="text-[14px] text-muted">No observations recorded.</p>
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
                        <p className="text-[14px] text-ink">{o.description || "—"}</p>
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
              <p className="text-[14px] text-muted">{cert.overallComments}</p>
            </Section>
          ) : null}
        </div>

        <div className="space-y-5">
          <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
            <h2 className="text-[15px] font-semibold text-ink">Details</h2>
            <dl className="mt-3 space-y-2.5">
              <Field label="Certificate no." value={cert.certificateNumber} />
              <Field label="Certification body" value={cert.certificationBody} />
              <Field label="Date of inspection" value={fullDate(cert.inspectionDate)} />
              <Field label="Next inspection due" value={fullDate(cert.nextInspectionDate)} />
              <Field label="Inspector" value={cert.inspectorName} />
            </dl>
          </section>

          <a
            href={`/pdf/certificate/${cert.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-[44px] items-center justify-center rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600"
          >
            Download PDF
          </a>

          {cert.jobId ? (
            <Link
              href={`/dashboard/jobs/${cert.jobId}`}
              className="flex h-[44px] items-center justify-center rounded-full border border-line text-[14px] font-medium text-ink hover:bg-canvas"
            >
              View the linked job
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
