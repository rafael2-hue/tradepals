import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getCustomer, listContactsLite } from "@/lib/customers";
import { JOB_STATUS_META } from "@/lib/jobs-types";
import CustomerForm from "@/components/dashboard/CustomerForm";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";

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
        <Link href="/dashboard/customers" className="text-[14px] text-brand-600 hover:underline">
          ← Back to customers
        </Link>
        <p className="mt-6 text-[15px] text-muted">Customer not found.</p>
      </div>
    );
  }

  const { customer: c, history, certs, isContact } = detail;
  const others = isContact && c.contactId ? await listContactsLite(ctx, c.contactId) : [];

  return (
    <div className="flex flex-col px-6 py-8 sm:px-10 sm:py-10 lg:h-[calc(100dvh_-_4rem)] lg:overflow-hidden">
      <Link
        href="/dashboard/customers"
        className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Customers
      </Link>

      <h1 className="mt-4 text-[26px] font-medium tracking-[-0.02em] text-ink">{c.name}</h1>

      <div className="mt-7 lg:flex lg:min-h-0 lg:flex-1 lg:gap-8">
        {/* Main column — the record + its actions */}
        <div className="min-w-0 flex-1 space-y-5 lg:min-h-0 lg:overflow-y-auto lg:pr-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
              <p className="text-[13px] text-faint">Jobs</p>
              <p className="mt-1 text-[26px] font-medium tracking-[-0.02em] text-ink">{c.jobCount}</p>
            </div>
            {canViewMoney ? (
              <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
                <p className="text-[13px] text-faint">Lifetime value</p>
                <p className="mt-1 text-[26px] font-medium tracking-[-0.02em] text-ink">{gbp(c.lifetimeValue)}</p>
              </div>
            ) : null}
          </div>

          {/* Contact — editable when it's a first-class contact, else read-only */}
          {isContact && c.contactId ? (
            <CustomerForm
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
            <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
              <h2 className="text-[15px] font-semibold text-ink">Contact</h2>
              <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field label="Email" value={c.email || "—"} />
                <Field label="Phone" value={c.phone || "—"} />
                <Field label="Address" value={c.address || "—"} />
              </dl>
            </section>
          )}

          <Link
            href="/dashboard/quotes/new"
            className="flex h-[44px] items-center justify-center rounded-full bg-brand-500 text-[14px] font-medium text-white hover:bg-brand-600"
          >
            New quote
          </Link>
        </div>

        {/* Right panel — context cards (WEB-77) */}
        <aside className="mt-6 space-y-4 lg:mt-0 lg:min-h-0 lg:w-[380px] lg:shrink-0 lg:overflow-y-auto">
          <CollapsibleCard title="Job history" count={history.length}>
            {history.length === 0 ? (
              <p className="text-[14px] text-faint">No jobs yet.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-line">
                <table className="w-full text-left">
                  <tbody>
                    {history.map((j) => {
                      const chip = JOB_STATUS_META[j.status];
                      return (
                        <tr key={j.id} className="border-b border-line last:border-0">
                          <td className="px-4 py-3">
                            <Link
                              href={`/dashboard/jobs/${j.id}`}
                              className="text-[14px] text-brand-700 hover:underline"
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
                            <td className="px-4 py-3 text-right text-[14px] text-ink">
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
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="text-[14px] text-ink">{value}</dd>
    </div>
  );
}
