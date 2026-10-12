/**
 * The electrician's calculators (WEB-310), one page each at /dashboard/tools/calculators/[id].
 * Founder, 12 Oct 2026: an electrician knows the maths, so a page is just the answer and
 * the inputs — short labels with their units, no explaining. Each spec here is that page:
 * its fields in order, and what it works out from them.
 *
 * COPYRIGHT: the BS 7671 / IET On-Site Guide tables (cable ratings, mV/A/m, correction and
 * k factors, per-metre resistances) are copyright, so they are NOT embedded: the
 * electrician types the figure from their own copy. Formulae and short regulatory limits
 * (RCD times, voltage-drop %, Cmin 0.95 behind Table 41.3, the 80% rule) are used as they
 * are. Sources: BS 7671:2018+A2, IET On-Site Guide, IET Guidance Note 3.
 */

export type CalcValues = Record<string, number | string | boolean>;

export type CalcField =
  | { kind: "number"; key: string; label: string; unit?: string; default: number }
  | { kind: "choice"; key: string; label?: string; default: string; options: { value: string; label: string }[] }
  | { kind: "toggle"; key: string; label: string; default: boolean };

/** What a calculator works out: the answer, large, then a pass or fail and a figure or two. */
export type CalcOutput = {
  label: string;
  value: string;
  unit?: string;
  check?: { ok: boolean; text: string };
  also?: { label: string; value: string }[];
};

export type Calculator = {
  id: string;
  name: string;
  /** Its line on the More tools tile: the formula, mostly. */
  line: string;
  /** More words search finds it by. */
  keywords: string;
  fields: CalcField[];
  compute: (v: CalcValues) => CalcOutput;
};

const n = (v: CalcValues[string] | undefined): number =>
  typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) || 0 : v ? 1 : 0;

/** A figure to `dp` places; "—" when the inputs can't give one. */
function fig(x: number, dp: number): string {
  if (!Number.isFinite(x)) return "—";
  return x.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** Rounded up to `dp` places, for a minimum that mustn't read smaller than it is. */
const up = (x: number, dp: number) => Math.ceil(x * 10 ** dp - 1e-9) / 10 ** dp;

/** Standard conductor sizes, mm². */
const SIZES = [1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300];

export const CALCULATORS: Calculator[] = [
  {
    id: "cable-size",
    name: "Cable size",
    line: "It ≥ In ÷ (Ca × Cg × Ci × Cf)",
    keywords: "cable size csa current carrying capacity tabulated it correction factors grouping ambient insulation bs 3036",
    fields: [
      { kind: "number", key: "in", label: "In", unit: "A", default: 32 },
      { kind: "number", key: "ca", label: "Ca", default: 1 },
      { kind: "number", key: "cg", label: "Cg", default: 1 },
      { kind: "number", key: "ci", label: "Ci", default: 1 },
      { kind: "toggle", key: "bs3036", label: "BS 3036 fuse", default: false },
    ],
    compute: (v) => {
      const factors = n(v.ca) * n(v.cg) * n(v.ci) * (v.bs3036 ? 0.725 : 1);
      const it = factors > 0 ? up(n(v.in) / factors, 1) : NaN;
      return { label: "Minimum It", value: fig(it, 1), unit: "A" };
    },
  },
  {
    id: "voltage-drop",
    name: "Voltage drop",
    line: "mV/A/m × Ib × L ÷ 1000",
    keywords: "voltage drop vd mv/a/m percent limit",
    fields: [
      { kind: "number", key: "mvam", label: "mV/A/m", default: 18 },
      { kind: "number", key: "ib", label: "Ib", unit: "A", default: 20 },
      { kind: "number", key: "len", label: "Length", unit: "m", default: 25 },
      {
        kind: "choice", key: "phase", default: "1",
        options: [{ value: "1", label: "Single-phase" }, { value: "3", label: "Three-phase" }],
      },
      {
        kind: "choice", key: "limit", default: "5",
        options: [{ value: "3", label: "Lighting 3%" }, { value: "5", label: "Other 5%" }],
      },
    ],
    compute: (v) => {
      const vd = (n(v.mvam) * n(v.ib) * n(v.len)) / 1000;
      const pct = (vd / (v.phase === "3" ? 400 : 230)) * 100;
      const limit = n(v.limit);
      const ok = pct <= limit + 1e-9;
      return {
        label: "Voltage drop",
        value: fig(vd, 2),
        unit: "V",
        check: Number.isFinite(pct) ? { ok, text: `${fig(pct, 2)}%, ${ok ? "within" : "over"} ${limit}%` } : undefined,
      };
    },
  },
  {
    id: "max-zs",
    name: "Max Zs",
    line: "U₀ × Cmin ÷ Ia",
    keywords: "max zs earth fault loop impedance mcb rcbo type b c d table 41.3 disconnection 80%",
    fields: [
      {
        kind: "choice", key: "type", label: "Type", default: "5",
        options: [{ value: "5", label: "B" }, { value: "10", label: "C" }, { value: "20", label: "D" }],
      },
      { kind: "number", key: "in", label: "In", unit: "A", default: 32 },
    ],
    compute: (v) => {
      // Table 41.3 is U₀ × Cmin ÷ Ia = 230 × 0.95 ÷ (5, 10 or 20 × In), to 2 places, in
      // hundredths here so 2.185 rounds to 2.19 as the table has it. A reading taken
      // cold is held to 80% of the table figure (GN3).
      const ia = n(v.type) * n(v.in);
      const table = ia > 0 ? Math.round(21850 / ia) : NaN;
      return {
        label: "Max Zs",
        value: fig(table / 100, 2),
        unit: "Ω",
        also: Number.isFinite(table)
          ? [{ label: "Max measured (80%)", value: `${fig(Math.round(table * 0.8) / 100, 2)} Ω` }]
          : undefined,
      };
    },
  },
  {
    id: "adiabatic",
    name: "Adiabatic",
    line: "S = √(I²t) ÷ k",
    keywords: "adiabatic cpc protective conductor minimum csa fault current k factor 543.1.3",
    fields: [
      { kind: "number", key: "i", label: "Fault current", unit: "A", default: 800 },
      { kind: "number", key: "t", label: "Time", unit: "s", default: 0.4 },
      { kind: "number", key: "k", label: "k", default: 115 },
    ],
    compute: (v) => {
      const k = n(v.k);
      const s = k > 0 ? Math.sqrt(n(v.i) ** 2 * n(v.t)) / k : NaN;
      const size = SIZES.find((x) => x >= s);
      return {
        label: "Minimum CPC",
        value: fig(up(s, 2), 2),
        unit: "mm²",
        also: size ? [{ label: "Next size up", value: `${size} mm²` }] : undefined,
      };
    },
  },
  {
    id: "conduit-fill",
    name: "Conduit & trunking fill",
    line: "45% trunking, 40% conduit",
    keywords: "conduit trunking fill space factor containment cables",
    fields: [
      {
        kind: "choice", key: "type", default: "trunking",
        options: [{ value: "trunking", label: "Trunking" }, { value: "conduit", label: "Conduit" }],
      },
      { kind: "number", key: "area", label: "Inside area", unit: "mm²", default: 1250 },
      { kind: "number", key: "dia", label: "Cable Ø", unit: "mm", default: 4.5 },
      { kind: "number", key: "count", label: "Cables", default: 6 },
    ],
    compute: (v) => {
      const limit = v.type === "conduit" ? 40 : 45;
      const one = (Math.PI / 4) * n(v.dia) ** 2;
      const area = n(v.area);
      const fill = area > 0 ? ((Math.floor(n(v.count)) * one) / area) * 100 : NaN;
      const ok = fill <= limit + 1e-9;
      return {
        label: "Fill",
        value: fig(fill, 1),
        unit: "%",
        check: Number.isFinite(fill) ? { ok, text: `${ok ? "Within" : "Over"} ${limit}%` } : undefined,
        also: one > 0 && area > 0 ? [{ label: "Max cables", value: String(Math.floor((area * limit) / 100 / one + 1e-9)) }] : undefined,
      };
    },
  },
  {
    id: "load-diversity",
    name: "Diversity",
    line: "Connected load × diversity",
    keywords: "load diversity maximum demand max demand connected load",
    fields: [
      { kind: "number", key: "load", label: "Connected load", unit: "A", default: 100 },
      { kind: "number", key: "div", label: "Diversity", unit: "%", default: 60 },
    ],
    compute: (v) => ({ label: "Max demand", value: fig((n(v.load) * n(v.div)) / 100, 1), unit: "A" }),
  },
  {
    id: "r1-r2",
    name: "R1+R2",
    line: "(r1 + r2) × L",
    keywords: "r1 r2 r1+r2 continuity expected resistance cpc line",
    fields: [
      { kind: "number", key: "rline", label: "r1", unit: "mΩ/m", default: 7.41 },
      { kind: "number", key: "rcpc", label: "r2", unit: "mΩ/m", default: 12.1 },
      { kind: "number", key: "len", label: "Length", unit: "m", default: 25 },
      {
        kind: "choice", key: "temp", default: "1",
        options: [{ value: "1", label: "20 °C" }, { value: "1.2", label: "70 °C" }],
      },
    ],
    compute: (v) => ({
      label: "R1+R2",
      value: fig(((n(v.rline) + n(v.rcpc)) * n(v.len) * n(v.temp)) / 1000, 2),
      unit: "Ω",
    }),
  },
  {
    id: "rcd-time",
    name: "RCD trip times",
    line: "Limits at ×½, ×1 and ×5",
    keywords: "rcd trip time disconnection time test ms type s general",
    fields: [
      {
        kind: "choice", key: "type", default: "general",
        options: [{ value: "general", label: "General" }, { value: "s", label: "Type S" }],
      },
      {
        kind: "choice", key: "idn", default: "30",
        options: [{ value: "30", label: "30 mA" }, { value: "100", label: "100 mA" }, { value: "300", label: "300 mA" }],
      },
    ],
    compute: (v) => {
      const s = v.type === "s";
      const idn = n(v.idn);
      return {
        label: `×1, ${fig(idn, 0)} mA`,
        value: s ? "130–500" : "≤ 300",
        unit: "ms",
        also: [
          { label: `×½, ${fig(idn / 2, 0)} mA`, value: "No trip" },
          { label: `×5, ${fig(idn * 5, 0)} mA`, value: s ? "50–150 ms" : "≤ 40 ms" },
        ],
      };
    },
  },
  {
    id: "lighting",
    name: "Lighting",
    line: "N = E × A ÷ (F × UF × MF)",
    keywords: "lighting lux lumen method luminaires fittings illuminance",
    fields: [
      { kind: "number", key: "lux", label: "Lux", default: 300 },
      { kind: "number", key: "area", label: "Area", unit: "m²", default: 40 },
      { kind: "number", key: "lumens", label: "Lumens", default: 3200 },
      { kind: "number", key: "uf", label: "UF", default: 0.6 },
      { kind: "number", key: "mf", label: "MF", default: 0.8 },
    ],
    compute: (v) => {
      const per = n(v.lumens) * n(v.uf) * n(v.mf);
      const exact = per > 0 ? (n(v.lux) * n(v.area)) / per : NaN;
      return {
        label: "Fittings",
        value: Number.isFinite(exact) ? String(Math.ceil(exact - 1e-9)) : "—",
        also: Number.isFinite(exact) ? [{ label: "Exact", value: fig(exact, 2) }] : undefined,
      };
    },
  },
];

export function getCalculator(id: string): Calculator | undefined {
  return CALCULATORS.find((c) => c.id === id);
}

export const calculatorHref = (id: string) => `/dashboard/tools/calculators/${id}`;
