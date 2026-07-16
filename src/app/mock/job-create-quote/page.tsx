import MockShell from "../_MockShell";
import JobDetailMock from "../_JobDetailMock";

/**
 * MOCK-ONLY route (WEB-444) — the redesigned Job detail with the create-quote
 * overlay open (blur-behind-live, × close). Reachable at /mock/job-create-quote.
 * Delete after sign-off.
 */
export const metadata = { title: "Mock · Create quote" };

export default function MockJobCreateQuotePage() {
  return (
    <MockShell>
      <JobDetailMock initialOverlay="quote" />
    </MockShell>
  );
}
