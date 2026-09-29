import Link from "next/link";
import type { JobLinks } from "@/lib/record-links";

type Kind = "job" | "quote" | "invoice" | "customer" | "project" | "certs";

/**
 * WEB-255 — the "Linked" context block on a detail page. Shows the record's related
 * job / quote / invoice / customer / project / certs, each clickable. Pass `exclude` to
 * drop the current record's own kind.
 */
export default function RecordLinks({ links, exclude = [] }: { links: JobLinks; exclude?: Kind[] }) {
  const has = (k: Kind) => !exclude.includes(k);
  const items: { href: string; label: string; value: string }[] = [];

  if (has("job")) items.push({ href: `/dashboard/jobs/${links.jobId}`, label: "Job", value: "Open the job" });
  if (has("quote") && links.hasQuote)
    items.push({ href: `/dashboard/quotes/${links.jobId}`, label: "Quote", value: "View the quote" });
  if (has("invoice") && links.isInvoiced)
    items.push({ href: `/dashboard/invoices/${links.jobId}`, label: "Invoice", value: "View the invoice" });
  if (has("customer") && links.contactId)
    items.push({
      href: `/dashboard/customers/c:${links.contactId}`,
      label: "Customer",
      value: links.contactName || "View customer",
    });
  if (has("project") && links.projectId)
    items.push({
      href: `/dashboard/projects/${links.projectId}`,
      label: "Project",
      value: links.projectName || "View project",
    });
  if (has("certs"))
    for (const c of links.certs)
      items.push({ href: `/dashboard/certificates/${c.id}`, label: "Certificate", value: c.type || "Certificate" });

  if (items.length === 0) return null;

  return (
    <section className="rounded-[18px] border border-line bg-paper p-5">
      <h2 className="text-[13px] font-semibold text-ink">Linked</h2>
      <div className="mt-3 space-y-2">
        {items.map((it, i) => (
          <Link
            key={i}
            href={it.href}
            className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[13px] transition-colors hover:bg-canvas"
          >
            <span className="text-faint">{it.label}</span>
            <span className="font-medium text-ink">{it.value}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
