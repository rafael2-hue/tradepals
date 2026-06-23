import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import InvoiceBuilder from "@/components/dashboard/InvoiceBuilder";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage() {
  await requireTabAccess("/dashboard/invoices");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const supabase = await createClient();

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

  return (
    <Page breadcrumb={[{ label: "Tools", href: "/dashboard/tools" }, { label: "New invoice" }]} title="New invoice">
      <InvoiceBuilder business={business} customers={customers} nextNumber={nextNumber} today={today} />
    </Page>
  );
}
