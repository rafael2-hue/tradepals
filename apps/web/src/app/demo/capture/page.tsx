import Page from "@/components/dashboard/Page";
import { HeaderSlotProvider, HeaderSlotTarget } from "@/components/dashboard/HeaderSlot";
import CaptureFlow from "@/components/dashboard/capture/CaptureFlow";
import { DEMO_CTX, demoJobs } from "@/lib/demo-data";
import { DEMO_CAPTURE_JOB_ID } from "@/lib/capture-demo";
import type { CaptureJobOption } from "@/lib/capture";

export const dynamic = "force-dynamic";

/**
 * Demo mirror of /dashboard/capture (WEB-325): the real Capture screen on three
 * sample photos with a pre-read result — walk photos → read → check → complete with
 * no account, no AI call and nothing saved. The screen says so.
 */
export default function DemoCapturePage() {
  const jobs: CaptureJobOption[] = demoJobs().map((jb) => ({
    id: jb.id,
    label: `${jb.customer} — ${jb.address}`,
    customer: jb.customer,
    address: jb.address,
  }));

  return (
    <HeaderSlotProvider>
      <Page breadcrumb={[{ label: "Capture" }]} title="Capture" actions={<HeaderSlotTarget />}>
        <CaptureFlow
          mode="demo"
          jobs={jobs}
          initialJobId={DEMO_CAPTURE_JOB_ID}
          biz={{ business_name: `${DEMO_CTX.businessName} Electrical`, phone: "0161 496 0732", email: "office@hartleyandsons.co.uk", based_city: "Manchester" }}
        />
      </Page>
    </HeaderSlotProvider>
  );
}
