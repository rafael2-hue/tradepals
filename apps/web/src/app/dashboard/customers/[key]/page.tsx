import Link from "next/link";
import { ShieldCheck, Mail } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getCustomer, listContactsLite, findContactDuplicates } from "@/lib/customers";
import { listStaff } from "@/lib/jobs";
import { JOB_STATUS_META, type JobEvent } from "@/lib/jobs-types";
import { getContactNotes, getContactEvents } from "@/lib/contact-notes";
import type { AuthoredNote } from "@/lib/job-notes";
import { updateContactFields } from "@/app/dashboard/customers/actions";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import CollapsibleCard from "@/components/dashboard/CollapsibleCard";
import Panel from "@/components/dashboard/Panel";
import PageHeader from "@/components/dashboard/PageHeader";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import { InlineField } from "@/components/dashboard/InlineField";
import AddressField from "@/components/dashboard/AddressField";
import CustomerProperties from "@/components/dashboard/CustomerProperties";
import CustomerRecordMenu from "@/components/dashboard/CustomerRecordMenu";
import CustomerKindToggle from "@/components/dashboard/CustomerKindToggle";
import PreferredContactPicker from "@/components/dashboard/PreferredContactPicker";
import CustomerTags from "@/components/dashboard/CustomerTags";
import DuplicateWarning from "@/components/dashboard/DuplicateWarning";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import ContactNotes from "@/components/dashboard/ContactNotes";
import CustomerDocuments from "@/components/dashboard/CustomerDocuments";
import JobActivity from "@/components/dashboard/JobActivity";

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
  const access = deriveAccess(ctx);
  const canViewMoney = access.can("view_financials");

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

  const { customer: c, history, certs, invoices, quotes, emails, documents } = detail;
  const cid = c.contactId; // first-class contact → inline-editable (WEB-242)
  const displayName = c.name.trim() || "New customer"; // breadcrumb/title; the heading stays empty → placeholder (WEB-250)
  const [others, staff, contactNotes, contactEvents, duplicates] = await Promise.all([
    cid ? listContactsLite(ctx, cid) : Promise.resolve([] as { id: string; name: string }[]),
    listStaff(ctx),
    cid ? getContactNotes(cid, ctx.userId) : Promise.resolve([] as AuthoredNote[]),
    cid ? getContactEvents(cid) : Promise.resolve([] as JobEvent[]),
    cid ? findContactDuplicates(ctx, cid) : Promise.resolve([] as { id: string; name: string }[]),
  ]);
  const ownerName = staff.find((s) => s.id === c.assignedTo)?.name ?? "Unassigned";

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      {cid ? (
        <RealtimeRefresh
          subs={[
            { table: "contacts", filter: `id=eq.${cid}` },
            { table: "contact_notes", filter: `contact_id=eq.${cid}` },
            { table: "contact_events", filter: `contact_id=eq.${cid}` },
            { table: "jobs", filter: `contact_id=eq.${cid}` },
          ]}
        />
      ) : null}
      <RecordDetailsProvider>
        <PageHeader
          breadcrumb={[
            { label: "Workspace" },
            { label: "Customers", href: "/dashboard/customers" },
            { label: displayName },
          ]}
          title={displayName}
          actions={
            <>
              {cid ? <CustomerRecordMenu contactId={cid} others={others} canDelete={access.isAdmin} /> : null}
              <OpenDetailsToggle />
            </>
          }
        />
        {/* Two panels — each scrolls independently */}
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 sm:mx-0 sm:px-0 lg:flex-row lg:gap-5 lg:overflow-hidden">
          {/* Main panel — inline-editable (WEB-242) */}
          <Panel className="min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto">
            <div className="space-y-6 p-5 sm:p-6">
              {/* De-dupe warning (WEB-245) */}
              {cid && duplicates.length ? <DuplicateWarning contactId={cid} duplicates={duplicates} /> : null}

              {/* Name */}
              {cid ? (
                <InlineField
                  id="customer-name"
                  value={c.name}
                  placeholder="Add a name"
                  addIcon={false}
                  onSave={async (v) => {
                    "use server";
                    await updateContactFields(cid, { name: v });
                  }}
                  className="-ml-1 text-[22px] font-medium tracking-[-0.02em] text-ink"
                />
              ) : (
                <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink">{c.name}</h2>
              )}

              {/* Individual / Business toggle (WEB-249) */}
              {cid ? (
                <CustomerKindToggle
                  value={c.kind ?? "individual"}
                  onSave={async (v) => {
                    "use server";
                    await updateContactFields(cid, { kind: v });
                  }}
                />
              ) : null}

              {/* Tags / segments (WEB-245) */}
              {cid ? (
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Tags</h2>
                  <CustomerTags contactId={cid} tags={c.tags ?? []} />
                </section>
              ) : null}

              {/* Stats */}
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

              {/* Contact — inline-edit for first-class contacts, read-only otherwise */}
              <section>
                <h2 className="mb-2 text-[13px] font-semibold text-ink">Contact</h2>
                {cid ? (
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    <EditRow label="Email">
                      <InlineField
                        value={c.email ?? ""}
                        placeholder="Add an email"
                        inputType="email"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { email: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Phone">
                      <InlineField
                        value={c.phone ?? ""}
                        placeholder="Add a phone"
                        inputType="tel"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { phone: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Alt phone">
                      <InlineField
                        value={c.phoneAlt ?? ""}
                        placeholder="Add a landline / office"
                        inputType="tel"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { phoneAlt: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Preferred">
                      <PreferredContactPicker
                        value={c.preferredContact ?? null}
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { preferredContact: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Address">
                      <AddressField
                        value={c.address}
                        placeholder="Add an address"
                        onSave={async (sel) => {
                          "use server";
                          return await updateContactFields(cid, { address: sel.address });
                        }}
                      />
                    </EditRow>
                  </dl>
                ) : (
                  <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field label="Email" value={c.email || "—"} />
                    <Field label="Phone" value={c.phone || "—"} />
                    <Field label="Address" value={c.address || "—"} />
                  </dl>
                )}
              </section>

              {/* Business details — revealed when kind = business (WEB-249) */}
              {cid && (c.kind ?? "individual") === "business" ? (
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Business</h2>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    <EditRow label="Company">
                      <InlineField
                        value={c.companyName ?? ""}
                        placeholder="Add a company name"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { companyName: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Billing">
                      <InlineField
                        value={c.emailBilling ?? ""}
                        placeholder="Add a billing email"
                        inputType="email"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { emailBilling: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="VAT no.">
                      <InlineField
                        value={c.vatNumber ?? ""}
                        placeholder="Add a VAT number"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { vatNumber: v });
                        }}
                      />
                    </EditRow>
                    <EditRow label="Terms">
                      <InlineField
                        value={c.paymentTerms ?? ""}
                        placeholder="e.g. Net 30"
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { paymentTerms: v });
                        }}
                      />
                    </EditRow>
                  </dl>
                </section>
              ) : null}

              {/* Notes (first-class contacts) */}
              {cid ? (
                <section>
                  <h2 className="mb-2 text-[13px] font-semibold text-ink">Notes</h2>
                  <InlineField
                    value={c.notes ?? ""}
                    placeholder="Add notes about this customer"
                    multiline
                    onSave={async (v) => {
                      "use server";
                      await updateContactFields(cid, { notes: v });
                    }}
                    className="block w-full whitespace-pre-wrap text-[13px] text-muted"
                  />
                </section>
              ) : null}
            </div>
          </Panel>

          {/* Context — collapsible cards (WEB-116) */}
          <RecordAside>
            <div className="flex shrink-0 flex-col gap-4 lg:w-[360px] lg:min-h-0 lg:overflow-y-auto">
              {cid ? (
                <CollapsibleCard title="Properties">
                  <CustomerProperties
                    contactId={cid}
                    staff={staff}
                    assignedTo={c.assignedTo ?? null}
                    ownerName={ownerName}
                    createdAt={c.createdAt ?? null}
                    updatedAt={c.updatedAt ?? null}
                  />
                </CollapsibleCard>
              ) : null}

              <CollapsibleCard title="Job history" count={history.length}>
                {history.length === 0 ? (
                  <p className="text-[13px] text-faint">No jobs yet.</p>
                ) : (
                  <table className="w-full text-left">
                    <tbody>
                      {history.map((j) => {
                        const chip = JOB_STATUS_META[j.status];
                        return (
                          <tr key={j.id} className="transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg">
                            <td className="px-4 py-3">
                              <Link href={`/dashboard/jobs/${j.id}`} className="text-[13px] text-ink hover:underline">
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
                              <StatusBadge {...chip} />
                            </td>
                            {canViewMoney ? (
                              <td className="px-4 py-3 text-right text-[13px] text-ink">{j.value ? gbp(j.value) : "—"}</td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CollapsibleCard>

              {/* Invoices + Quotes — derived from the customer's jobs (WEB-244) */}
              {canViewMoney && invoices.length > 0 ? (
                <CollapsibleCard title="Invoices" count={invoices.length}>
                  <ul className="space-y-0.5">
                    {invoices.map((inv) => (
                      <li key={inv.jobId}>
                        <Link
                          href={`/dashboard/jobs/${inv.jobId}`}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-canvas"
                        >
                          <span className="text-[13px]">
                            <span className={inv.paid ? "font-medium text-green-600" : "text-muted"}>{inv.status}</span>
                            {inv.createdAt ? (
                              <span className="ml-2 text-[12px] text-faint">
                                {new Date(inv.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[13px] font-medium text-ink">{gbp(inv.amount)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CollapsibleCard>
              ) : null}

              {canViewMoney && quotes.length > 0 ? (
                <CollapsibleCard title="Quotes" count={quotes.length}>
                  <ul className="space-y-0.5">
                    {quotes.map((q) => (
                      <li key={q.jobId}>
                        <Link
                          href={`/dashboard/jobs/${q.jobId}`}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-canvas"
                        >
                          <span className="text-[13px]">
                            <span className="text-muted">{q.official ? "Official quote" : "Estimate"}</span>
                            {q.createdAt ? (
                              <span className="ml-2 text-[12px] text-faint">
                                {new Date(q.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[13px] font-medium text-ink">{gbp(q.estimate)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CollapsibleCard>
              ) : null}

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

              {/* Emails already linked to the customer's jobs (WEB-252) — read-only,
                  each opens the Inbox thread like the Job record's linked-emails card. */}
              {emails.length > 0 ? (
                <CollapsibleCard title="Linked emails" count={emails.length}>
                  <div className="space-y-2.5">
                    {emails.map((e) => (
                      <Link
                        key={e.id}
                        href="/dashboard/inbox"
                        className="block rounded-xl border border-line bg-paper px-3.5 py-2.5 transition-colors hover:border-ink/20"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                            <span className="truncate text-[13px] font-medium text-ink">{e.subject || "(no subject)"}</span>
                          </span>
                          {e.createdAt ? (
                            <span className="shrink-0 text-[11px] text-faint">
                              {new Date(e.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                            </span>
                          ) : null}
                        </div>
                        {e.fromEmail ? <p className="mt-0.5 truncate text-[12px] text-muted">{e.fromEmail}</p> : null}
                        {e.snippet ? <p className="mt-1 line-clamp-2 text-[12px] text-faint">{e.snippet}</p> : null}
                      </Link>
                    ))}
                  </div>
                </CollapsibleCard>
              ) : null}

              {/* Documents linked to the customer or their jobs (WEB-252) — read-only,
                  click opens the file via a signed URL. */}
              {documents.length > 0 ? (
                <CollapsibleCard title="Documents" count={documents.length}>
                  <CustomerDocuments docs={documents} />
                </CollapsibleCard>
              ) : null}

              {cid ? (
                <CollapsibleCard title="Notes" count={contactNotes.length}>
                  <ContactNotes contactId={cid} notes={contactNotes} />
                </CollapsibleCard>
              ) : null}

              {cid ? (
                <CollapsibleCard title="Activity" count={contactEvents.length}>
                  <JobActivity events={contactEvents} />
                </CollapsibleCard>
              ) : null}
            </div>
          </RecordAside>
        </div>
      </RecordDetailsProvider>
    </div>
  );
}

function EditRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <dt className="w-16 shrink-0 text-[12px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-[13px] text-ink">{children}</dd>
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
