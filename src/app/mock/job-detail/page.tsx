import MockShell from "../_MockShell";
import JobDetailMock from "../_JobDetailMock";

/**
 * MOCK-ONLY route (WEB-444) — the redesigned Job detail for founder review. No auth,
 * no data: reachable at /mock/job-detail. Delete after the redesign is signed off.
 */
export const metadata = { title: "Mock · Job detail" };

export default function MockJobDetailPage() {
  return (
    <MockShell>
      <JobDetailMock />
    </MockShell>
  );
}
