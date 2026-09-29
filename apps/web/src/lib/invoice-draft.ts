import { createClient } from "@/lib/supabase/server";

/**
 * Seeding an invoice draft from a job (WEB-281 · WEB-446). Extracted from
 * /dashboard/invoices/new so the Job detail's create-invoice overlay seeds from the
 * exact same source of truth as the full-page builder — one path, not two.
 *
 * The invoice lives in the job's `official_quote`/`quote` JSONB: `line_items` carry
 * the canonical LineItem keys (`estimated_hours`/`estimated_cost`) plus the additive
 * invoice-only `quantity`/`unit_price`, so we read the invoice keys first and fall
 * back to the quote keys for a job that has only ever been quoted.
 */
export type InvoiceDraftSeed = {
  jobId: string;
  recip: { name: string; phone: string; email: string; address: string };
  lines: { description: string; quantity: number; unitPrice: number }[];
  taxRate: number;
  invoiceNumber: string;
  issuedDate: string;
  dueDate: string;
  sectionHeading: string;
  footerNote: string;
};

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The account's next sequential invoice number (INV-0001…), by invoiced-job count. */
export async function nextInvoiceNumber(userId: string): Promise<string> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("electrician_id", userId)
    .not("invoice_amount", "is", null);
  return `INV-${String((count ?? 0) + 1).padStart(4, "0")}`;
}

export async function getInvoiceDraftSeed(
  jobId: string,
  fallbackNumber: string,
  today: string,
): Promise<InvoiceDraftSeed | null> {
  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, customer_name, customer_phone, customer_email, quote, official_quote")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return null;

  const q = ((job.official_quote ?? job.quote) ?? {}) as Record<string, unknown>;
  const rawLines = Array.isArray(q.line_items) ? (q.line_items as Record<string, unknown>[]) : [];
  const lines = rawLines.length
    ? rawLines.map((li) => ({
        description: String(li.description ?? ""),
        quantity: Number(li.quantity ?? li.estimated_hours ?? 1) || 1,
        unitPrice: Number(li.unit_price ?? li.estimated_cost ?? 0) || 0,
      }))
    : [
        {
          description: (q.job_summary as string) || "Electrical work",
          quantity: 1,
          unitPrice: Number(q.total_estimate_high ?? q.total_estimate_low ?? 0) || 0,
        },
      ];

  return {
    jobId: job.id as string,
    recip: {
      name: (job.customer_name as string) || (q.customer_name as string) || "",
      phone: (job.customer_phone as string) || "",
      email: (job.customer_email as string) || "",
      address: (q.customer_address as string) || "",
    },
    lines,
    taxRate: Number(q.tax_rate ?? 0) || 0,
    invoiceNumber: (q.invoice_number as string) || fallbackNumber,
    issuedDate: (q.issued_date as string) || today,
    dueDate: (q.due_date as string) || "",
    sectionHeading: (q.section_heading as string) || (q.job_summary as string) || "For services rendered",
    footerNote: (q.footer_note as string) || (q.notes as string) || "Thanks for your business!",
  };
}
