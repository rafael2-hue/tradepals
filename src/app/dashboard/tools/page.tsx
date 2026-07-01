import Link from "next/link";
import {
  FileText,
  Receipt,
  ShieldCheck,
  FlaskConical,
  Pencil,
  ScanLine,
  Bell,
  Sun,
  Plug,
  Layers,
  Warning,
  Wallet,
  type LucideIcon,
} from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

/**
 * Tools catalog (WEB-99, WEB-296) — the full electrician toolbox. Live tools open
 * their create flow; not-yet-built ones (`soon`) render greyed with a "Coming soon"
 * badge so users can see what's on the way. Actual builds tracked under WEB-297.
 */
type Tool = {
  name: string;
  desc: string;
  icon: LucideIcon;
  href: string | null;
  need?: "view_financials" | "certificates";
  soon?: boolean;
};

const TOOLS: Tool[] = [
  // Live
  { name: "Quote", desc: "Build and send a customer quote — manually or by voice.", icon: FileText, href: "/dashboard/quotes/new" },
  { name: "Invoice", desc: "Create and send an invoice for payment.", icon: Receipt, href: "/dashboard/invoices/new", need: "view_financials" },
  { name: "EICR", desc: "Electrical Installation Condition Report — inspect and test an existing installation.", icon: ShieldCheck, href: "/dashboard/certificates", need: "certificates" },
  { name: "EIC", desc: "Electrical Installation Certificate — certify new work or an addition.", icon: ShieldCheck, href: "/dashboard/certificates", need: "certificates" },
  { name: "Minor Works", desc: "Minor Electrical Installation Works Certificate for a single-circuit job.", icon: ShieldCheck, href: "/dashboard/certificates", need: "certificates" },
  { name: "Test", desc: "Schedule of Test Results and other test forms — fill by voice, export to Excel.", icon: FlaskConical, href: "/dashboard/tools/tests" },
  { name: "PDF editor", desc: "Open any PDF, fill it in, date + sign it, then save or export.", icon: Pencil, href: "/dashboard/pdf-editor" },
  // Coming soon (WEB-297)
  { name: "PAT testing", desc: "Log portable appliance tests with pass/fail results and labels.", icon: ScanLine, href: null, soon: true },
  { name: "Fire alarm (BS 5839)", desc: "Design, install and commissioning certificates for fire alarm systems.", icon: Bell, href: null, soon: true },
  { name: "Emergency lighting (BS 5266)", desc: "Completion and periodic inspection certificates for emergency lighting.", icon: Sun, href: null, soon: true },
  { name: "EV charger", desc: "Installation certificate for EV charge points (BS 7671 + IET Code of Practice).", icon: Plug, href: null, soon: true },
  { name: "Materials / parts list", desc: "Build a materials list and price up the parts for a job.", icon: Layers, href: null, soon: true },
  { name: "RAMS", desc: "Risk assessment and method statement for a job.", icon: Warning, href: null, soon: true },
  { name: "Expenses & mileage", desc: "Track job expenses and mileage for the books.", icon: Wallet, href: null, soon: true },
];

export default async function ToolsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  const tools = TOOLS.filter((t) => {
    if (t.need === "view_financials") return access.can("view_financials");
    if (t.need === "certificates") return access.hasFeature("certificates");
    return true;
  });

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Tools" }]} title="Tools">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {tools.map((t) => {
          const Icon = t.icon;
          const inner = (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-canvas text-ink">
                <Icon className="h-5 w-5" />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <p className="text-[13px] font-semibold text-ink">{t.name}</p>
                {t.soon ? (
                  <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">Coming soon</span>
                ) : null}
              </div>
              <p className="mt-1 text-[13px] text-muted">{t.desc}</p>
            </>
          );
          return t.href ? (
            <Link
              key={t.name}
              href={t.href}
              className="rounded-[18px] border border-line bg-paper p-5 transition-colors hover:border-ink/20"
            >
              {inner}
            </Link>
          ) : (
            <div key={t.name} className="rounded-[18px] border border-line bg-paper p-5 opacity-70">
              {inner}
            </div>
          );
        })}
      </div>
    </Page>
  );
}
