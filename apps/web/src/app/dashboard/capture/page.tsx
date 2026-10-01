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
import type { CaptureJobOption } from "@/lib/capture";

export const dynamic = "force-dynamic";

/**
 * Capture — photograph the board, the chart and the test sheet; the AI fills the
 * certificate; the electrician checks each section and completes it onto the job.
 * `?job=<id>` (from a job's Certificate tab) preselects the job. When the package's
 * certificates are used up (only while packages are enforced) it says so up front,
 * before any photos are taken.
 */
export default async function CapturePage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  await requireTabAccess("/dashboard/capture");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // Certify has no Jobs, so there's nothing to attach to.
  const withJobs = deriveAccess(ctx).canArea("jobs");
  const supabase = await createClient();
  const [{ job }, all, room, { data: biz }] = await Promise.all([
    searchParams,
    withJobs ? listJobs(ctx) : Promise.resolve([]),
    checkCertificateAllowance(ctx),
    // The certificate's title block, the same columns the PDF reads (pdf/certificate).
    supabase
      .from("electricians")
      .select("business_name, logo_url, phone, email, company_number, company_email, based_city, operating_city")
      .eq("id", ctx.userId)
      .maybeSingle(),
  ]);
  const jobs: CaptureJobOption[] = all.map((jb) => {
    const hint = jb.address?.trim() || jb.jobSummary?.trim() || "";
    return { id: jb.id, label: hint ? `${jb.customer} — ${hint}` : jb.customer, customer: jb.customer, address: jb.address ?? "" };
  });
  const initialJobId = job && jobs.some((j) => j.id === job) ? job : null;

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
        <CaptureFlow mode="live" jobs={jobs} initialJobId={initialJobId} biz={(biz ?? null) as Biz} />
      </Page>
    </HeaderSlotProvider>
  );
}
