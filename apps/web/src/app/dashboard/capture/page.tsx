import Link from "next/link";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { listJobs } from "@/lib/jobs";
import { checkCertificateAllowance } from "@/lib/billing";
import { createClient } from "@/lib/supabase/server";
import type { Biz } from "@/components/cert-pdf/CertForms";
import Page from "@/components/dashboard/Page";
import { HeaderSlotProvider, HeaderSlotTarget } from "@/components/dashboard/HeaderSlot";
import CaptureFlow from "@/components/dashboard/capture/CaptureFlow";
import {
  CAPTURE_CERT_TYPES,
  isCaptureCertType,
  type CaptureCertType,
  type CaptureCopySource,
  type CaptureJobOption,
} from "@/lib/capture";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";

export const dynamic = "force-dynamic";

/**
 * Capture — photograph the board, the chart and the test sheet; the AI fills the
 * certificate; the electrician checks each section and completes it onto the job.
 * `?job=<id>` (from a job's Certificate tab) preselects the job, `?type=<cert type>` (from a
 * More tools tile or a search result) the certificate. If the account is ever
 * out of certificates (no cap under pay as you go) it says so up front,
 * before any photos are taken.
 */
export default async function CapturePage({ searchParams }: { searchParams: Promise<{ job?: string; type?: string }> }) {
  await requireTabAccess("/dashboard/capture");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // Without Jobs there is nothing to attach to.
  const withJobs = deriveAccess(ctx).canArea("jobs");
  const supabase = await createClient();
  const [{ job, type }, all, room, { data: biz }, { data: recent }] = await Promise.all([
    searchParams,
    withJobs ? listJobs(ctx) : Promise.resolve([]),
    checkCertificateAllowance(ctx),
    // The certificate's title block, the same columns the PDF reads (pdf/certificate).
    supabase
      .from("electricians")
      .select("business_name, logo_url, phone, email, company_number, company_email, based_city, operating_city")
      .eq("id", ctx.userId)
      .maybeSingle(),
    // Earlier certificates to start from (blocks of flats, repeat landlords).
    supabase
      .from("eicr_certificates")
      .select("id, certificate_type, installation_address, client_name, date_of_inspection, created_at")
      .eq("electrician_id", ctx.userId)
      .in("certificate_type", [...CAPTURE_CERT_TYPES])
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const copySources: CaptureCopySource[] = ((recent ?? []) as Record<string, string | null>[])
    .filter((c) => isCaptureCertType(c.certificate_type))
    .map((c) => {
      const where = c.installation_address?.trim() || c.client_name?.trim() || "No address";
      const when = (c.date_of_inspection || c.created_at || "").slice(0, 10);
      const type = c.certificate_type as CaptureCertType;
      return { id: c.id as string, type, label: `${CERT_TYPE_META[type].label} · ${where}${when ? ` · ${when}` : ""}` };
    });
  const jobs: CaptureJobOption[] = all.map((jb) => {
    const hint = jb.address?.trim() || jb.jobSummary?.trim() || "";
    return { id: jb.id, label: hint ? `${jb.customer} — ${hint}` : jb.customer, customer: jb.customer, address: jb.address ?? "" };
  });
  const initialJobId = job && jobs.some((j) => j.id === job) ? job : null;
  const initialType: CertType = type && type in CERT_TYPE_META ? (type as CertType) : "eicr";

  return (
    <HeaderSlotProvider>
      <Page breadcrumb={[{ label: "Capture" }]} title="Capture" actions={<HeaderSlotTarget />}>
        {room.ok ? null : (
          <p className="mb-5 text-[13px] text-muted">
            <span className="font-medium text-ink">{room.short}</span>{" "}
            <Link href="/dashboard/settings/billing" className="font-medium text-ink underline underline-offset-2">
              Plan &amp; payments
            </Link>
          </p>
        )}
        <CaptureFlow
          mode="live"
          jobs={jobs}
          initialJobId={initialJobId}
          initialType={initialType}
          biz={(biz ?? null) as Biz}
          copySources={copySources}
          signerName={ctx.contactName}
        />
      </Page>
    </HeaderSlotProvider>
  );
}
