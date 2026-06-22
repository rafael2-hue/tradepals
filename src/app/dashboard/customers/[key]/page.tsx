import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getCustomer, listContactsLite } from "@/lib/customers";
import { JOB_STATUS_META } from "@/lib/jobs-types";
import CustomerForm from "@/components/dashboard/CustomerForm";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";

export const dynamic = "force-dynamic";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

export default async function CustomerDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const canViewMoney = deriveAccess(ctx).can("view_financials");

  const detail = await getCustomer(ctx, decodeURIComponent(key));

  if (!detail) {
    return (
      <div className="px-6 py-10 sm:px-10">
        <Link href="/dashboard/customers" className="text-[13px] text-brand-600 hover:underline">
          ← Back to customers
        </Link>
        <p className="mt-6 text-[13px] text-muted">Customer not found.</p>
      </div>
    );
  }

  const { customer: c, history, certs, isContact } = detail;
  const others = isContact && c.contactId ? await listContactsLite(ctx, c.contactId) : [];

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <RecordDetailsProvider>
      <PageHeader
        breadcrumb={[
          { label: "Workspace" },
          { label: "Customers", href: "/dashboard/customers" },
          { label: c.name },
        ]}
        title={c.name}
        actions={<OpenDetailsToggle />}
      />
      {/* Two panels — each scrolls independently */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 pt-4 lg:flex-row lg:gap-5">
        {/* Main panel */}
        <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
          <div className="space-y-6 p-5 sm:p-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-[13px] text-faint">Jobs</p>
                <p className="mt-1 text-[20px] font-medium tracking-[-0.02em] text-ink">{c.jobCount}</p>
              </div>
              {canViewMoney ? (
                <div>
                  <p className="text-[13px] text-faint">Lifetime value</p>
                  <p className="mt-1 text-[20px] font-medium tracking-[-0.02em] text-ink">{gbp(c.lifetimeValue)}</p>
                </div>
              ) : null}
            </div>

            {isContact && c.contactId ? (
              <CustomerForm
                flat
                contact={{
                  id: c.contactId,
                  name: c.name,
                  phone: c.phone ?? "",
                  email: c.email ?? "",
                  address: c.address,
                  notes: c.notes ?? "",
                }}
                others={others}
              />
            ) : (
              <section>
                <h2 className="text-[13px] font-semibold text-ink">Contact</h2>
                <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Field label="Email" value={c.email || "—"} />
                  <Field label="Phone" value={c.phone || "—"} />
                  <Field label="Address" value={c.address || "—"} />
                </dl>
              </section>
            )}

            <Link
              href="/dashboard/quotes/new"
              className="flex h-[44px] items-center justify-center rounded-full bg-brand-500 text-[13px] font-medium text-white hover:bg-brand-600"
            >
              New quote
            </Link>
          </div>
        </Panel>

        {/* Context panel */}
        <RecordAside>
        <Panel className="shrink-0 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
          <div className="divide-y divide-line px-5">
            <CollapsibleCard title="Job history" count={history.length}>
              {history.length === 0 ? (
                <p className="text-[13px] text-faint">No jobs yet.</p>
              ) : (
                <div className="">
                  <table className="w-full text-left">
                    <tbody>
                      {history.map((j) => {
                        const chip = JOB_STATUS_META[j.status];
                        return (
                          <tr key={j.id} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                            <td className="px-4 py-3">
                              <Link
                                href={`/dashboard/jobs/${j.id}`}
                                className="text-[13px] text-brand-700 hover:underline"
                              >
                                {j.createdAt
                                  ? new Date(j.createdAt).toLocaleDateString("en-GB", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "Job"}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>
                                {chip.label}
                              </span>
                            </td>
                            {canViewMoney ? (
                              <td className="px-4 py-3 text-right text-[13px] text-ink">
                                {j.value ? gbp(j.value) : "—"}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CollapsibleCard>

            {certs.length > 0 ? (
              <CollapsibleCard title="Certificates" count={certs.length}>
                <div className="flex flex-wrap gap-2.5">
                  {certs.map((cert) => (
                    <span
                      key={cert.id}
                      className="flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-[13px] font-medium text-muted"
                    >
                      <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                      {cert.type}
                      {cert.status === "completed" ? " ✓" : ""}
                    </span>
                  ))}
                </div>
              </CollapsibleCard>
            ) : null}
          </div>
        </Panel>
        </RecordAside>
      </div>
      </RecordDetailsProvider>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[13px] text-ink">{value}</dd>
    </div>
  );
}
