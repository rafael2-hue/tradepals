import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listJobs } from "@/lib/jobs";
import Page from "@/components/dashboard/Page";
import { HeaderSlotProvider, HeaderSlotTarget } from "@/components/dashboard/HeaderSlot";
import CaptureFlow from "@/components/dashboard/capture/CaptureFlow";
import type { CaptureJobOption } from "@/lib/capture";

export const dynamic = "force-dynamic";

/**
 * Capture — photograph the board, the chart and the test sheet; the AI fills the
 * certificate; the electrician checks each section and completes it onto the job.
 * `?job=<id>` (from a job's Certificate tab) preselects the job.
 */
export default async function CapturePage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  await requireTabAccess("/dashboard/capture");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const [{ job }, all] = await Promise.all([searchParams, listJobs(ctx)]);
  const jobs: CaptureJobOption[] = all.map((jb) => {
    const hint = jb.address?.trim() || jb.jobSummary?.trim() || "";
    return { id: jb.id, label: hint ? `${jb.customer} — ${hint}` : jb.customer, customer: jb.customer, address: jb.address ?? "" };
  });
  const initialJobId = job && jobs.some((j) => j.id === job) ? job : null;

  return (
    <HeaderSlotProvider>
      <Page breadcrumb={[{ label: "Capture" }]} title="Capture" actions={<HeaderSlotTarget />}>
        <CaptureFlow mode="live" jobs={jobs} initialJobId={initialJobId} />
      </Page>
    </HeaderSlotProvider>
  );
}
