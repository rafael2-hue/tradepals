import Link from "next/link";
import {
  FileText,
  Receipt,
  ShieldCheck,
  FlaskConical,
  ScanLine,
  Bell,
  Sun,
  Plug,
  Warning,
  Calculator,
  LayoutTemplate,
  StickyNote,
  Layers,
  Wrench,
  BatteryCharging,
  Broadcast,
  type LucideIcon,
} from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import Page from "@/components/dashboard/Page";
import { CERT_CATEGORIES, type CertType } from "@/lib/certificates-types";

export const dynamic = "force-dynamic";

/**
 * Tools catalog (WEB-99 · WEB-296 · WEB-309) — the electrician's toolbox, grouped
 * into categories (each tool listed once). Live tools open their flow; not-yet-built
 * ones (`soon`) render greyed with a "Coming soon" badge. Builds tracked under WEB-297
 * (certs) and WEB-310 (calculators).
 */
type Tool = {
  name: string;
  desc: string;
  icon: LucideIcon;
  href: string | null;
  // WEB-413 — the employee/owner layer gate. `create_quotes` + `view_financials`
  // (Quote/Invoice) are owner-only by default; `certificates` maps to the
  // `use_certificates` capability (ON for employees by default). No `need` = the
  // employee-safe field layer (calculators, tests, RAMS…), visible to everyone.
  need?: "create_quotes" | "view_financials" | "certificates";
  soon?: boolean;
};

type Category = { title: string; tools: Tool[] };

/** Each certificate's tile, grouped on the page by the shared CERT_CATEGORIES. */
const CERT_TOOLS: Record<CertType, Tool> = {
  eic: { name: "EIC", desc: "Electrical Installation Certificate — certify new work or an addition.", icon: ShieldCheck, href: "/dashboard/certificates/new?type=eic", need: "certificates" },
  eicr: { name: "EICR", desc: "Electrical Installation Condition Report — inspect and test an existing installation.", icon: ShieldCheck, href: "/dashboard/certificates/new?type=eicr", need: "certificates" },
  meiwc: { name: "Minor Works", desc: "Minor Electrical Installation Works Certificate for a single-circuit job.", icon: ShieldCheck, href: "/dashboard/certificates/new?type=meiwc", need: "certificates" },
  pat: { name: "PAT testing", desc: "Portable appliance inspection & test report — appliance register with pass/fail.", icon: ScanLine, href: "/dashboard/certificates/new?type=pat", need: "certificates" },
  fire_alarm: { name: "Fire alarm (BS 5839)", desc: "Fire detection & alarm system certificate — design/install/commission/periodic.", icon: Bell, href: "/dashboard/certificates/new?type=fire_alarm", need: "certificates" },
  emergency_lighting: { name: "Emergency lighting (BS 5266)", desc: "Emergency lighting completion & periodic inspection certificate.", icon: Sun, href: "/dashboard/certificates/new?type=emergency_lighting", need: "certificates" },
  ev_charger: { name: "EV charger", desc: "EV charging installation certificate (BS 7671 + IET Code of Practice).", icon: Plug, href: "/dashboard/certificates/new?type=ev_charger", need: "certificates" },
  solar_pv: { name: "Solar PV", desc: "Solar photovoltaic installation certificate — DC string tests, inverter, MCS & DNO refs.", icon: Sun, href: "/dashboard/certificates/new?type=solar_pv", need: "certificates" },
  battery_storage: { name: "Battery storage", desc: "Electrical energy storage system certificate — capacity, chemistry, location & protection.", icon: BatteryCharging, href: "/dashboard/certificates/new?type=battery_storage", need: "certificates" },
  dno_notification: { name: "G98/G99 DNO notification", desc: "Notify the DNO of a generator / storage connection under EREC G98 / G99.", icon: Broadcast, href: "/dashboard/certificates/new?type=dno_notification", need: "certificates" },
};

const CATEGORIES: Category[] = [
  {
    title: "Quote & bill",
    tools: [
      { name: "Quote", desc: "Build and send a customer quote — manually or by voice.", icon: FileText, href: "/dashboard/quotes/new", need: "create_quotes" },
      { name: "Invoice", desc: "Create and send an invoice for payment.", icon: Receipt, href: "/dashboard/invoices/new", need: "view_financials" },
    ],
  },
  ...CERT_CATEGORIES.map((c) => ({
    title: `Certificates · ${c.label}`,
    tools: c.types.map((t) => CERT_TOOLS[t]),
  })),
  {
    title: "Testing",
    tools: [
      {
        name: "Schedule of Test Results",
        desc: "R1+R2 & ring-final continuity, insulation resistance, polarity, Zs, Ze, PFC, RCD trip time, earth-electrode, functional — fill by voice, export to Excel.",
        icon: FlaskConical,
        href: "/dashboard/tools/tests",
      },
      {
        name: "Circuit schedule",
        desc: "Consumer-unit / distribution-board door legend — fill the circuit table by voice, print to PDF or save to Documents.",
        icon: LayoutTemplate,
        href: "/dashboard/tools/circuit-schedule",
      },
    ],
  },
  {
    title: "Calculators",
    tools: [
      { name: "Cable size", desc: "Design current + correction factors (grouping · ambient · insulation) → cable CSA.", icon: Calculator, href: "/dashboard/tools/calculators#cable-size" },
      { name: "Voltage drop", desc: "mV/A/m × length × current → voltage-drop % against the limit.", icon: Calculator, href: "/dashboard/tools/calculators#voltage-drop" },
      { name: "Max Zs", desc: "Max permitted earth-loop impedance for a device type + rating (compare to measured).", icon: Calculator, href: "/dashboard/tools/calculators#max-zs" },
      { name: "Adiabatic", desc: "√(I²t) ÷ k → minimum CPC size for the fault current.", icon: Calculator, href: "/dashboard/tools/calculators#adiabatic" },
      { name: "Conduit & trunking fill", desc: "Cable cross-section against the containment space factor.", icon: Calculator, href: "/dashboard/tools/calculators#conduit-fill" },
      { name: "Load / diversity", desc: "Connected load × diversity → assessed maximum demand.", icon: Calculator, href: "/dashboard/tools/calculators#load-diversity" },
      { name: "R1+R2 expected", desc: "Expected R1+R2 from conductor size + length to sanity-check test results.", icon: Calculator, href: "/dashboard/tools/calculators#r1-r2" },
      { name: "RCD disconnection time", desc: "Max permitted disconnection times for an RCD type at IΔn.", icon: Calculator, href: "/dashboard/tools/calculators#rcd-time" },
      { name: "Lighting (lux / lumen)", desc: "Lumen method: lux × area ÷ (lumens × UF × MF) → fittings + spacing.", icon: Calculator, href: "/dashboard/tools/calculators#lighting" },
    ],
  },
  {
    title: "Reports",
    tools: [
      {
        name: "Service / callout report",
        desc: "Reactive-visit report — fault, findings, work done, parts & recommendations by voice, save a PDF to Documents.",
        icon: Wrench,
        href: "/dashboard/tools/service-report",
      },
    ],
  },
  {
    title: "Compliance",
    tools: [
      { name: "RAMS", desc: "Risk assessment + method statement pack — fill a standard electrical template and save it as a PDF.", icon: Warning, href: "/dashboard/tools/rams" },
      { name: "Danger notification", desc: "Electrical Danger Notification (BS 7671 / GN3) — issue a formal notice for a C1/C2 dangerous condition, print or save to Documents.", icon: StickyNote, href: "/dashboard/tools/edn" },
    ],
  },
  {
    title: "Handover",
    tools: [
      { name: "Handover pack", desc: "Bundle a job's certificates + saved test-result/RAMS files into one branded client O&M PDF.", icon: Layers, href: "/dashboard/tools/handover" },
    ],
  },
];

function ToolTile({ t }: { t: Tool }) {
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
    <Link href={t.href} className="rounded-[18px] border border-line bg-paper p-5 transition-colors hover:border-ink/20">
      {inner}
    </Link>
  ) : (
    <div className="rounded-[18px] border border-line bg-paper p-5 opacity-70">{inner}</div>
  );
}

export default async function ToolsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const access = deriveAccess(ctx);

  // WEB-413 — two-layer Tools. The money tools (Quote/Invoice) are owner-only by
  // default; certificates follow the `use_certificates` capability (ON by default
  // for employees). Everything without a `need` is the employee-safe field layer.
  const canSee = (t: Tool) => {
    if (t.need === "create_quotes") return access.can("create_quotes");
    if (t.need === "view_financials") return access.can("view_financials");
    if (t.need === "certificates") return access.can("use_certificates");
    return true;
  };

  const groups = CATEGORIES.map((c) => ({ title: c.title, tools: c.tools.filter(canSee) })).filter(
    (c) => c.tools.length > 0,
  );

  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "More tools" }]} title="More tools">
      <div className="space-y-8">
        {groups.map((c) => (
          <section key={c.title}>
            <h2 className="mb-3 text-[12px] font-medium text-faint">{c.title}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {c.tools.map((t) => (
                <ToolTile key={t.name} t={t} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}
