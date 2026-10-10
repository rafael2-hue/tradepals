import Link from "next/link";
import { ShieldCheck } from "@/lib/icons";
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
import PageHeader from "@/components/dashboard/PageHeader";
import { RecordDetailsProvider, OpenDetailsToggle, RecordAside } from "@/components/dashboard/RecordDetails";
import { InlineField } from "@/components/dashboard/InlineField";
import AddressField from "@/components/dashboard/AddressField";
import CustomerProperties from "@/components/dashboard/CustomerProperties";
import CustomerRecordMenu from "@/components/dashboard/CustomerRecordMenu";
import CustomerKindToggle from "@/components/dashboard/CustomerKindToggle";
import PreferredContactPicker from "@/components/dashboard/PreferredContactPicker";
import CustomerTags from "@/components/dashboard/CustomerTags";
import MoreDetails from "@/components/dashboard/MoreDetails";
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

  const kind = c.kind ?? "individual";
  // One quiet line under the name instead of a stats block (simplicity, 9 Oct 2026).
  const summary = [
    kind === "business" && c.companyName ? c.companyName : null,
    c.jobCount ? `${c.jobCount} ${c.jobCount === 1 ? "job" : "jobs"}` : null,
    canViewMoney && c.lifetimeValue > 0 ? `${gbp(c.lifetimeValue)} spent` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const shortDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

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
          mobileTitle={false}
          actions={
            <>
              {cid ? <CustomerRecordMenu contactId={cid} others={others} canDelete={access.isAdmin} /> : null}
              <OpenDetailsToggle />
            </>
          }
        />
        {/* Simplicity first (founder, 9 Oct 2026): the record sits directly on the canvas,
            no cards — who they are and how to reach them on the left, their jobs, money,
            paperwork and notes on the right. Each column scrolls on its own on computers. */}
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-9 overflow-y-auto px-4 pt-5 sm:mx-0 sm:px-0 lg:flex-row lg:gap-12 lg:overflow-hidden">
          <div className="min-w-0 space-y-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {/* De-dupe warning (WEB-245) */}
            {cid && duplicates.length ? <DuplicateWarning contactId={cid} duplicates={duplicates} /> : null}

            {/* Name, one summary line, tags */}
            <div className="space-y-3">
              <div>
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
                    className="-ml-1 text-[22px] font-medium tracking-[-0.02em] text-ink max-lg:text-[20px] max-lg:font-semibold"
                  />
                ) : (
                  <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink max-lg:text-[20px] max-lg:font-semibold">{c.name}</h2>
                )}
                {summary ? <p className="mt-0.5 text-[13px] text-faint">{summary}</p> : null}
              </div>
              {/* Tags / segments (WEB-245) */}
              {cid ? <CustomerTags contactId={cid} tags={c.tags ?? []} /> : null}
            </div>

            {/* Contact — inline-edit for first-class contacts, read-only otherwise */}
            {cid ? (
              <div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">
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
                  <EditRow label="Address">
                    <AddressField
                      value={c.address}
                      placeholder="Add an address"
                      className="rounded-md px-1 py-0.5 text-left text-[13px] text-ink transition-colors hover:bg-canvas"
                      onSave={async (sel) => {
                        "use server";
                        return await updateContactFields(cid, { address: sel.address });
                      }}
                    />
                  </EditRow>
                </dl>

                {/* The rest — second phone, how they like to be reached, and the business
                    fields (WEB-249) — under More details; open when any of it is filled in. */}
                <div className="mt-1">
                  <MoreDetails defaultOpen={Boolean(c.phoneAlt || c.preferredContact || kind === "business")}>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">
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
                      <EditRow label="Prefers">
                        <PreferredContactPicker
                          value={c.preferredContact ?? null}
                          onSave={async (v) => {
                            "use server";
                            await updateContactFields(cid, { preferredContact: v });
                          }}
                        />
                      </EditRow>
                      <EditRow label="Type">
                        <CustomerKindToggle
                          value={kind}
                          onSave={async (v) => {
                            "use server";
                            await updateContactFields(cid, { kind: v });
                          }}
                        />
                      </EditRow>
                      {kind === "business" ? (
                        <>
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
                        </>
                      ) : null}
                    </dl>
                  </MoreDetails>
                </div>
              </div>
            ) : (
              <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field label="Email" value={c.email || "—"} />
                <Field label="Phone" value={c.phone || "—"} />
                <Field label="Address" value={c.address || "—"} />
              </dl>
            )}
          </div>

          {/* Their jobs, money, paperwork and notes — plain sections (WEB-116), the
              empty ones left out; history and the owner folded away at the end. */}
          <RecordAside>
            <div className="flex shrink-0 flex-col gap-6 lg:w-[340px] lg:min-h-0 lg:overflow-y-auto">
              <CollapsibleCard title="Jobs" count={history.length}>
                {history.length === 0 ? (
                  <p className="text-[13px] text-faint">No jobs yet.</p>
                ) : (
                  <ul className="-mx-2">
                    {history.map((j) => {
                      const date = j.createdAt ? shortDate(j.createdAt) : "";
                      return (
                        <li key={j.id}>
                          <Link
                            href={`/dashboard/jobs/${j.id}`}
                            className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-ink/5"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] text-ink">{j.title || date || "Job"}</span>
                              {j.title && date ? <span className="block text-[12px] text-faint">{date}</span> : null}
                            </span>
                            <StatusBadge {...JOB_STATUS_META[j.status]} size="sm" />
                            {canViewMoney ? (
                              <span className="w-[60px] shrink-0 text-right text-[13px] tabular-nums text-ink">{j.value ? gbp(j.value) : "—"}</span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CollapsibleCard>

              {/* Invoices + Quotes — derived from the customer's jobs (WEB-244) */}
              {canViewMoney && invoices.length > 0 ? (
                <CollapsibleCard title="Invoices" count={invoices.length}>
                  <ul className="-mx-2">
                    {invoices.map((inv) => (
                      <li key={inv.jobId}>
                        <Link
                          href={`/dashboard/jobs/${inv.jobId}`}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-ink/5"
                        >
                          <span className="text-[13px]">
                            <span className={inv.paid ? "font-medium text-green-600" : "text-muted"}>{inv.status}</span>
                            {inv.createdAt ? <span className="ml-2 text-[12px] text-faint">{shortDate(inv.createdAt)}</span> : null}
                          </span>
                          <span className="text-[13px] font-medium tabular-nums text-ink">{gbp(inv.amount)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CollapsibleCard>
              ) : null}

              {canViewMoney && quotes.length > 0 ? (
                <CollapsibleCard title="Quotes" count={quotes.length}>
                  <ul className="-mx-2">
                    {quotes.map((q) => (
                      <li key={q.jobId}>
                        <Link
                          href={`/dashboard/jobs/${q.jobId}`}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-ink/5"
                        >
                          <span className="text-[13px]">
                            <span className="text-muted">{q.official ? "Official quote" : "Estimate"}</span>
                            {q.createdAt ? <span className="ml-2 text-[12px] text-faint">{shortDate(q.createdAt)}</span> : null}
                          </span>
                          <span className="text-[13px] font-medium tabular-nums text-ink">{gbp(q.estimate)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CollapsibleCard>
              ) : null}

              {certs.length > 0 ? (
                <CollapsibleCard title="Certificates" count={certs.length}>
                  <div className="flex flex-wrap gap-2">
                    {certs.map((cert) => (
                      <span
                        key={cert.id}
                        className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-muted"
                      >
                        <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                        {cert.type}
                        {cert.status === "completed" ? " ✓" : ""}
                      </span>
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

              {/* Emails already linked to the customer's jobs (WEB-252) — read-only,
                  each opens the Inbox. */}
              {emails.length > 0 ? (
                <CollapsibleCard title="Emails" count={emails.length}>
                  <ul className="-mx-2">
                    {emails.map((e) => (
                      <li key={e.id}>
                        <Link href="/dashboard/inbox" className="block rounded-lg px-2 py-1.5 transition-colors hover:bg-ink/5">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-[13px] text-ink">{e.subject || "(no subject)"}</span>
                            {e.createdAt ? (
                              <span className="shrink-0 text-[12px] text-faint">
                                {new Date(e.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                              </span>
                            ) : null}
                          </span>
                          {e.snippet ? <span className="block truncate text-[12px] text-faint">{e.snippet}</span> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CollapsibleCard>
              ) : null}

              {/* One Notes: the older single note field (shown while it holds something)
                  above the authored notes thread (WEB-243). */}
              {cid ? (
                <CollapsibleCard title="Notes" count={contactNotes.length + (c.notes?.trim() ? 1 : 0)}>
                  {c.notes?.trim() ? (
                    <div className="mb-3">
                      <InlineField
                        value={c.notes}
                        placeholder="Add notes about this customer"
                        multiline
                        onSave={async (v) => {
                          "use server";
                          await updateContactFields(cid, { notes: v });
                        }}
                        className="block w-full whitespace-pre-wrap text-[13px] text-muted"
                      />
                    </div>
                  ) : null}
                  <ContactNotes contactId={cid} notes={contactNotes} />
                </CollapsibleCard>
              ) : null}

              {cid && contactEvents.length > 0 ? (
                <CollapsibleCard title="History" count={contactEvents.length} defaultOpen={false}>
                  <JobActivity events={contactEvents} />
                </CollapsibleCard>
              ) : null}

              {cid ? (
                <CollapsibleCard title="Owner and dates" defaultOpen={false}>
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
