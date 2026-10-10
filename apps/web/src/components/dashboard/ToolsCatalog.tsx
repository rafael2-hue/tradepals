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
  ChevronRight,
  BatteryCharging,
  Broadcast,
  LayoutTemplate,
  StickyNote,
  Layers,
  Wrench,
  Truck,
  type LucideIcon,
} from "@/lib/icons";
import type { deriveAccess } from "@/lib/access";
import { CERT_CATEGORIES, type CertType } from "@/lib/certificates-types";

/**
 * The More tools catalog (WEB-99 · WEB-296 · WEB-309) — the one list, rendered by
 * both /dashboard/tools and the public demo (WEB-325), so the two never drift. Live
 * tools open their flow; not-yet-built ones (`soon`) render greyed with a "Coming
 * soon" badge.
 */
type Tool = {
  name: string;
  desc: string;
  icon: LucideIcon;
  href: string | null;
  need?: "create_quotes" | "view_financials" | "certificates";
  soon?: boolean;
};

type Category = { title: string; tools: Tool[] };

/** Each certificate's tile, grouped on the page by the shared CERT_CATEGORIES. A tile
 *  starts that certificate in Capture (founder, 9 Oct 2026: every certificate begins
 *  there, photos or not). */
const CERT_TOOLS: Record<CertType, Tool> = {
  eicr: { name: "EICR", desc: "Electrical Installation Condition Report — inspect and test an existing installation.", icon: ShieldCheck, href: "/dashboard/capture?type=eicr", need: "certificates" },
  eic: { name: "EIC", desc: "Electrical Installation Certificate — certify new work or an addition.", icon: ShieldCheck, href: "/dashboard/capture?type=eic", need: "certificates" },
  meiwc: { name: "Minor Works", desc: "Minor Electrical Installation Works Certificate for a single-circuit job.", icon: ShieldCheck, href: "/dashboard/capture?type=meiwc", need: "certificates" },
  pat: { name: "PAT testing", desc: "Portable appliance inspection & test report — appliance register with pass/fail.", icon: ScanLine, href: "/dashboard/capture?type=pat", need: "certificates" },
  fire_alarm: { name: "Fire alarm (BS 5839)", desc: "Fire detection & alarm system certificate — design/install/commission/periodic.", icon: Bell, href: "/dashboard/capture?type=fire_alarm", need: "certificates" },
  emergency_lighting: { name: "Emergency lighting (BS 5266)", desc: "Emergency lighting completion & periodic inspection certificate.", icon: Sun, href: "/dashboard/capture?type=emergency_lighting", need: "certificates" },
  ev_charger: { name: "EV charger", desc: "EV charging installation certificate (BS 7671 + IET Code of Practice).", icon: Plug, href: "/dashboard/capture?type=ev_charger", need: "certificates" },
  solar_pv: { name: "Solar PV", desc: "Solar photovoltaic installation certificate — DC string tests, inverter, MCS & DNO refs.", icon: Sun, href: "/dashboard/capture?type=solar_pv", need: "certificates" },
  battery_storage: { name: "Battery storage", desc: "Electrical energy storage system certificate — capacity, chemistry, location & protection.", icon: BatteryCharging, href: "/dashboard/capture?type=battery_storage", need: "certificates" },
  dno_notification: { name: "G98/G99 DNO notification", desc: "Notify the DNO of a generator / storage connection under EREC G98 / G99.", icon: Broadcast, href: "/dashboard/capture?type=dno_notification", need: "certificates" },
};

const YOUR_CERTS: Tool = {
  name: "Your certificates",
  desc: "Every certificate you've made — open, download or send one.",
  icon: ShieldCheck,
  href: "/dashboard/certificates",
  need: "certificates",
};

const CATEGORIES: Category[] = [
  {
    title: "Quote & bill",
    tools: [
      { name: "Quote", desc: "Build and send a customer quote — manually or by voice.", icon: FileText, href: "/dashboard/quotes/new", need: "create_quotes" },
      { name: "Invoice", desc: "Create and send an invoice for payment.", icon: Receipt, href: "/dashboard/invoices/new", need: "view_financials" },
    ],
  },
  ...CERT_CATEGORIES.map((c, i) => ({
    title: `Certificates · ${c.label}`,
    // The list of every certificate leads the first group (it left the sidebar, 9 Oct 2026).
    tools: [...(i === 0 ? [YOUR_CERTS] : []), ...c.types.map((t) => CERT_TOOLS[t])],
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
        desc: "Consumer-unit / distribution-board door legend — fill the circuit table by voice and print it to PDF.",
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
        desc: "Reactive-visit report — fault, findings, work done, parts & recommendations by voice, as a PDF or saved on the job.",
        icon: Wrench,
        href: "/dashboard/tools/service-report",
      },
    ],
  },
  {
    title: "Compliance",
    tools: [
      { name: "RAMS", desc: "Risk assessment + method statement pack — fill a standard electrical template and save it as a PDF.", icon: Warning, href: "/dashboard/tools/rams" },
      { name: "Danger notification", desc: "Electrical Danger Notification (BS 7671 / GN3) — issue a formal notice for a C1/C2 dangerous condition and print it.", icon: StickyNote, href: "/dashboard/tools/edn" },
    ],
  },
  {
    title: "Handover",
    tools: [
      { name: "Handover pack", desc: "Bundle a job's certificates + saved test-result/RAMS files into one branded client O&M PDF.", icon: Layers, href: "/dashboard/tools/handover" },
    ],
  },
  // Parts left the sidebar for here (founder, 10 Oct 2026). Still a front-end preview
  // (WEB-486), so it's a coming-soon tile.
  {
    title: "Materials",
    tools: [
      { name: "Parts", desc: "Order materials by voice and compare wholesaler prices.", icon: Truck, href: null, soon: true },
    ],
  },
];

function ToolTile({ t }: { t: Tool }) {
  const Icon = t.icon;
  // Phones: a compact row (icon · name · one line), grouped like a settings list.
  // Wider screens: the card.
  const inner = (
    <>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink sm:h-11 sm:w-11 sm:rounded-xl">
        <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
      </div>
      <div className="min-w-0 flex-1 sm:mt-3">
        <div className="flex items-center gap-2">
          <p className="text-[15px] font-semibold text-ink sm:text-[13px]">{t.name}</p>
          {t.soon ? (
            <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">Coming soon</span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[13px] text-muted sm:mt-1 sm:whitespace-normal">{t.desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-faint sm:hidden" />
    </>
  );
  const shell =
    "flex min-w-0 items-center gap-3 px-3.5 py-3 sm:block sm:rounded-[18px] sm:border sm:border-line sm:bg-paper sm:p-5";
  return t.href ? (
    <Link href={t.href} className={`${shell} transition-colors active:bg-canvas sm:hover:border-ink/20`}>
      {inner}
    </Link>
  ) : (
    <div className={`${shell} opacity-70`}>{inner}</div>
  );
}

export default function ToolsCatalogView({ access }: { access: ReturnType<typeof deriveAccess> }) {
  const canSee = (t: Tool) => {
    // Every account has quotes and invoices (pay as you go, lib/packages.ts); the
    // capability decides for staff.
    if (t.need === "create_quotes") return access.can("create_quotes") && access.canArea("quotes");
    if (t.need === "view_financials") return access.can("view_financials") && access.canArea("invoices");
    if (t.need === "certificates") return access.can("use_certificates");
    return true;
  };

  const groups = CATEGORIES.map((c) => ({ title: c.title, tools: c.tools.filter(canSee) })).filter(
    (c) => c.tools.length > 0,
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {groups.map((c) => (
        <section key={c.title}>
          <h2 className="mb-3 text-[12px] font-medium text-faint">{c.title}</h2>
          <div className="grid divide-y divide-line overflow-hidden rounded-xl border border-line sm:grid-cols-2 sm:gap-4 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 lg:grid-cols-3 2xl:grid-cols-4">
            {c.tools.map((t) => (
              <ToolTile key={t.name} t={t} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
