import MockShell from "../_MockShell";
import JobDetailMock from "../_JobDetailMock";

/**
 * MOCK-ONLY route (WEB-444) — the redesigned Job detail with the create-invoice
 * overlay open (blur-behind-live, × close). Reachable at /mock/job-create-invoice.
 * Delete after sign-off.
 */
export const metadata = { title: "Mock · Create invoice" };

export default function MockJobCreateInvoicePage() {
  return (
    <MockShell>
      <JobDetailMock initialOverlay="invoice" />
    </MockShell>
  );
}
