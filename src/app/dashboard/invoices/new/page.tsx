import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import InvoiceBuilder from "@/components/dashboard/InvoiceBuilder";
import Page from "@/components/dashboard/Page";
import { ToolAssistProvider, ToolAssistButtons } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ job?: string }>;
}) {
  await requireTabAccess("/dashboard/invoices");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const supabase = await createClient();
  const { job: jobId } = await searchParams;

  const [bizRes, contactsRes, countRes] = await Promise.all([
    supabase
      .from("electricians")
      .select("business_name, phone, email, service_area, logo_url, invoice_logo_url, invoice_brand_color")
      .eq("id", ctx.userId)
      .maybeSingle(),
    supabase
      .from("contacts")
      .select("id, name, email, phone, address")
      .eq("electrician_id", ctx.userId)
      .order("name")
      .limit(500),
    supabase
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("electrician_id", ctx.userId)
      .not("invoice_amount", "is", null),
  ]);

  const b = (bizRes.data ?? {}) as Record<string, string | null>;
  const business = {
    name: b.business_name ?? "",
    logo: b.invoice_logo_url || b.logo_url || null,
    address: b.service_area ?? "",
    email: b.email ?? "",
    phone: b.phone ?? "",
    brandColor: b.invoice_brand_color || "#0d0d0d",
  };
  const customers = ((contactsRes.data ?? []) as Record<string, string | null>[]).map((c) => ({
    id: c.id as string,
    name: (c.name as string) || "Customer",
    email: c.email ?? "",
    phone: c.phone ?? "",
    address: c.address ?? "",
  }));
  const nextNumber = `INV-${String((countRes.count ?? 0) + 1).padStart(4, "0")}`;
  const today = new Date().toISOString().slice(0, 10);

  // WEB-281 — edit-before-send: if ?job=<id>, pre-fill the builder from that job so the
  // user can tweak line items + email copy, then "Save & send" updates the job in place.
  let initialJob:
    | {
        jobId: string;
        recip: { name: string; phone: string; email: string; address: string };
        lines: { description: string; quantity: number; unitPrice: number }[];
        taxRate: number;
        invoiceNumber: string;
        issuedDate: string;
        dueDate: string;
        sectionHeading: string;
        footerNote: string;
      }
    | undefined;
  if (jobId) {
    const { data: job } = await supabase
      .from("jobs")
      .select("id, customer_name, customer_phone, customer_email, quote, official_quote")
      .eq("id", jobId)
      .maybeSingle();
    if (job) {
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
      initialJob = {
        jobId: job.id as string,
        recip: {
          name: (job.customer_name as string) || (q.customer_name as string) || "",
          phone: (job.customer_phone as string) || "",
          email: (job.customer_email as string) || "",
          address: (q.customer_address as string) || "",
        },
        lines,
        taxRate: Number(q.tax_rate ?? 0) || 0,
        invoiceNumber: (q.invoice_number as string) || nextNumber,
        issuedDate: (q.issued_date as string) || today,
        dueDate: (q.due_date as string) || "",
        sectionHeading: (q.section_heading as string) || (q.job_summary as string) || "For services rendered",
        footerNote: (q.footer_note as string) || (q.notes as string) || "Thanks for your business!",
      };
    }
  }

  const label = initialJob ? "Edit invoice" : "New invoice";
  return (
    <ToolAssistProvider>
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label }]}
        title={label}
        actions={<ToolAssistButtons />}
      >
        <InvoiceBuilder
          business={business}
          customers={customers}
          nextNumber={nextNumber}
          today={today}
          initialJob={initialJob}
        />
      </Page>
    </ToolAssistProvider>
  );
}
