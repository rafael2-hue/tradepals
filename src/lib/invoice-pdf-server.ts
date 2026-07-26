import "server-only";
import { createClient } from "@/lib/supabase/server";
import { resolveCustomerName } from "@/lib/job-customer";
import type { InvoicePdfData, InvoicePdfLine } from "@/lib/invoice-pdf";

/**
 * WEB-290 — gather a job's invoice data (job quote + the electrician's business profile)
 * into the shape the PDF generator wants. Reused by the send flow (attach to email) and
 * the in-app download route. RLS scopes the reads to the caller's account.
 */
export async function getInvoicePdfDataForJob(jobId: string): Promise<InvoicePdfData | null> {
  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select(
      "id, electrician_id, customer_name, customer_phone, customer_email, quote, official_quote, invoice_amount, payment_url",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return null;

  const q = ((job.official_quote ?? job.quote) ?? {}) as Record<string, unknown>;
  const { data: biz } = await supabase
    .from("electricians")
    .select("business_name, logo_url, invoice_logo_url, invoice_brand_color, service_area, email, phone, company_number, vat_number")
    .eq("id", job.electrician_id)
    .maybeSingle();

  const amount =
    (job.invoice_amount as number) ?? (q.total_estimate_high as number) ?? (q.total_estimate_low as number) ?? 0;
  const rawLines = Array.isArray(q.line_items) ? (q.line_items as Record<string, unknown>[]) : [];
  const lineItems: InvoicePdfLine[] = rawLines.length
    ? rawLines.map((li) => ({
        description: String(li.description ?? ""),
        quantity: Number(li.quantity ?? li.estimated_hours ?? 1) || 1,
        unitPrice: Number(li.unit_price ?? li.estimated_cost ?? 0) || 0,
      }))
    : [{ description: (q.job_summary as string) || "Electrical work", quantity: 1, unitPrice: Number(amount) || 0 }];

  return {
    business: {
      name: (biz?.business_name as string) ?? "",
      logoUrl: (biz?.invoice_logo_url as string) || (biz?.logo_url as string) || null,
      address: (biz?.service_area as string) ?? "",
      email: (biz?.email as string) ?? "",
      phone: (biz?.phone as string) ?? "",
      brandColor: (biz?.invoice_brand_color as string) || undefined,
      companyNumber: (biz?.company_number as string) || undefined,
      vatNumber: (biz?.vat_number as string) || undefined,
    },
    recipient: {
      name: resolveCustomerName(job, "") || (q.customer_name as string) || "Customer",
      address: (q.customer_address as string) || "",
    },
    invoiceNumber: (q.invoice_number as string) || `INV-${String(jobId).slice(0, 8).toUpperCase()}`,
    issuedDate: (q.issued_date as string) || new Date().toISOString(),
    dueDate: (q.due_date as string) || undefined,
    lineItems,
    taxRate: Number(q.tax_rate) || 0,
    sectionHeading: (q.section_heading as string) || (q.job_summary as string) || undefined,
    footerNote: (q.footer_note as string) || (q.notes as string) || undefined,
    paymentUrl: (job.payment_url as string) || null,
  };
}
