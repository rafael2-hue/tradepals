import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { SettingsShell } from "@/components/dashboard/SettingsShell";
import SettingsForm from "@/components/dashboard/SettingsForm";
import LogoUpload from "@/components/dashboard/LogoUpload";
import Avatar from "@/components/dashboard/Avatar";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("electricians")
    .select(
      "business_name, contact_name, first_name, last_name, phone, email, company_email, company_number, based_city, operating_city, service_area, slug, avatar_url, logo_url, invoice_logo_url, invoice_brand_color, invoice_secondary_color, invoice_button_text, vat_number, payment_terms, niceic_number, napit_number, stroma_number",
    )
    .eq("id", ctx.userId)
    .maybeSingle();
  if (!row) return null;

  return (
    <SettingsShell title="Profile">
      <div className="flex items-center gap-4 rounded-[18px] border border-line bg-paper p-6">
        <Avatar name={row.business_name ?? ctx.businessName} src={row.logo_url ?? ctx.logoUrl} size="md" />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink">{row.business_name || "Your business"}</p>
          <p className="text-[13px] text-faint">{row.email || ctx.email}</p>
        </div>
      </div>

      <SettingsForm
        initial={{
          business_name: row.business_name ?? "",
          company_email: row.company_email ?? row.email ?? "",
          company_number: row.company_number ?? "",
          based_city: row.based_city ?? "",
          operating_city: row.operating_city ?? "",
          first_name: row.first_name ?? "",
          last_name: row.last_name ?? "",
          phone: row.phone ?? "",
          invoice_brand_color: row.invoice_brand_color ?? "",
          invoice_secondary_color: row.invoice_secondary_color ?? "",
          invoice_button_text: row.invoice_button_text ?? "",
          slug: row.slug ?? "",
          vat_number: row.vat_number ?? "",
          payment_terms: row.payment_terms ?? "",
          niceic_number: row.niceic_number ?? "",
          napit_number: row.napit_number ?? "",
          stroma_number: row.stroma_number ?? "",
        }}
        canBranding={access.can("invoice_branding")}
      />

      <LogoUpload
        avatarUrl={(row.avatar_url as string) ?? null}
        companyUrl={(row.logo_url as string) ?? null}
        invoiceUrl={(row.invoice_logo_url as string) ?? null}
      />
    </SettingsShell>
  );
}
