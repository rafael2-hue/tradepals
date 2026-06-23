import Link from "next/link";
import { FileText, Receipt, ShieldCheck, FlaskConical, Pencil, type LucideIcon } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

/**
 * Tools catalog (WEB-99) — a browsable launcher of the four deliverables an
 * electrician produces. App-launcher style; each entry opens that tool's create
 * flow. Exactly four, nothing else.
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
  { name: "Quote", desc: "Build and send a customer quote — manually or by voice.", icon: FileText, href: "/dashboard/quotes/new" },
  { name: "Invoice", desc: "Create and send an invoice for payment.", icon: Receipt, href: "/dashboard/invoices/new", need: "view_financials" },
  { name: "Certificate", desc: "Issue an EICR, EIC or MEIWC — edit, scan or template.", icon: ShieldCheck, href: "/dashboard/certificates", need: "certificates" },
  { name: "Test", desc: "Fill a test form (e.g. Fire Exit) by voice, then export to Excel.", icon: FlaskConical, href: "/dashboard/tools/tests" },
  { name: "PDF editor", desc: "Open any PDF, fill it in, date + sign it, then save or export.", icon: Pencil, href: "/dashboard/pdf-editor" },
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
