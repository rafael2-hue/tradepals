/**
 * Electrician's on-site calculators (WEB-310, grounded in the sources for WEB-311).
 *
 * COPYRIGHT: BS 7671 / IET On-Site Guide tables (cable ratings, mV/A/m, correction
 * factors, k factors, per-metre resistances) are copyrighted, so this file does NOT
 * embed them. Each calculator implements the *formula* (formulae aren't copyrightable)
 * and asks the user to enter the tabulated figure they read from their own copy of the
 * standard. Regulatory limits that are short facts (RCD times, IR minimum, voltage-drop
 * % limits) are stated as guidance. Sources: BS 7671:2018+A2, IET On-Site Guide (18th
 * A2), IET Guidance Note 3 (2022).
 */

export type CalcField =
  | { kind: "number"; key: string; label: string; unit?: string; default: number; decimals?: number; min?: number; hint?: string }
  | { kind: "select"; key: string; label: string; default: string; options: { value: string; label: string }[] };

export type CalcValues = Record<string, number | string>;
export type CalcResult = { label: string; value: string; hint?: string; warn?: boolean; good?: boolean };

export type Calculator = {
  id: string;
  name: string;
  blurb: string;
  ref: string;
  fields: CalcField[];
  compute: (v: CalcValues) => CalcResult[];
};

const n = (v: number | string): number => (typeof v === "number" ? v : parseFloat(v) || 0);
const s = (v: number | string): string => String(v);
function fmt(x: number, dp = 2): string {
  if (!Number.isFinite(x)) return "—";
  return x.toLocaleString("en-GB", { maximumFractionDigits: dp, minimumFractionDigits: 0 });
}

export const CALCULATORS: Calculator[] = [
  {
    id: "cable-size",
    name: "Cable size",
    blurb: "Work out the required tabulated capacity from the design current and your correction factors — then pick a cable whose tabulated rating meets it (from your BS 7671 table).",
    ref: "BS 7671 reg 523 + Appendix 4 · It = Ib ÷ (Ca·Cg·Ci·Cs)",
    fields: [
      { kind: "number", key: "ib", label: "Design current Ib", unit: "A", default: 32, decimals: 1, min: 0 },
      { kind: "number", key: "ca", label: "Ambient temp factor Ca", default: 1, decimals: 2, min: 0, hint: "BS 7671 Table 4B1" },
      { kind: "number", key: "cg", label: "Grouping factor Cg", default: 1, decimals: 2, min: 0, hint: "Table 4C1" },
      { kind: "number", key: "ci", label: "Thermal insulation factor Ci", default: 1, decimals: 2, min: 0, hint: "reg 523.9" },
      { kind: "number", key: "cs", label: "BS 3036 fuse factor Cs", default: 1, decimals: 2, min: 0, hint: "0.725 with a semi-enclosed fuse, else 1" },
    ],
    compute: (v) => {
      const factors = n(v.ca) * n(v.cg) * n(v.ci) * n(v.cs);
      const it = factors > 0 ? n(v.ib) / factors : Infinity;
      return [
        { label: "Required tabulated capacity Iₜ", value: `${fmt(it, 1)} A`, good: true, hint: "Ib ÷ (Ca·Cg·Ci·Cs)" },
        { label: "Next step", value: "Pick a cable with Iₜ ≥ this", hint: "from BS 7671 Table 4D1A–4J (your install method)" },
      ];
    },
  },
  {
    id: "voltage-drop",
    name: "Voltage drop",
    blurb: "Enter the mV/A/m for your cable (read from the BS 7671 table) — the calc does the drop and checks it against the limit.",
    ref: "BS 7671 App 4 + reg 525 · Vd = (mV/A/m × Ib × L) ÷ 1000",
    fields: [
      { kind: "number", key: "mvam", label: "mV/A/m for the cable", default: 18, decimals: 2, min: 0, hint: "BS 7671 Table 4D1B–4J (use the single- or 3-phase column to match)" },
      { kind: "number", key: "ib", label: "Current Ib", unit: "A", default: 20, decimals: 1, min: 0 },
      { kind: "number", key: "len", label: "Run length", unit: "m", default: 25, decimals: 1, min: 0 },
      {
        kind: "select", key: "phase", label: "System", default: "1",
        options: [{ value: "1", label: "Single-phase 230 V" }, { value: "3", label: "Three-phase 400 V" }],
      },
      {
        kind: "select", key: "limit", label: "Limit", default: "5",
        options: [{ value: "3", label: "3% — lighting" }, { value: "5", label: "5% — other uses" }],
      },
    ],
    compute: (v) => {
      const vd = (n(v.mvam) * n(v.ib) * n(v.len)) / 1000;
      const un = s(v.phase) === "3" ? 400 : 230;
      const pct = (vd / un) * 100;
      const limit = n(v.limit);
      const limitV = (limit / 100) * un;
      return [
        { label: "Voltage drop", value: `${fmt(vd, 2)} V`, hint: "use the mV/A/m column that matches your phases" },
        { label: "As % of Un", value: `${fmt(pct, 2)} %`, hint: `Un = ${un} V` },
        pct <= limit
          ? { label: `Within ${limit}% limit`, value: `OK (≤ ${fmt(limitV, 1)} V)`, good: true }
          : { label: `Over ${limit}% limit`, value: `Fails (> ${fmt(limitV, 1)} V)`, warn: true, hint: "Increase CSA or shorten the run" },
      ];
    },
  },
  {
    id: "max-zs",
    name: "Max Zs",
    blurb: "Maximum earth-loop impedance for a device, derived from U₀ and the instantaneous trip current — plus the 0.8 rule-of-thumb for a reading taken at ambient temperature.",
    ref: "BS 7671 Ch 41 · Zs = U₀ ÷ Iₐ (Iₐ = 5/10/20 × In for a Type B/C/D MCB)",
    fields: [
      {
        kind: "select", key: "type", label: "BS EN 60898 MCB type", default: "B",
        options: [
          { value: "5", label: "Type B (5 × In)" },
          { value: "10", label: "Type C (10 × In)" },
          { value: "20", label: "Type D (20 × In)" },
        ],
      },
      { kind: "number", key: "in", label: "Rating In", unit: "A", default: 32, decimals: 0, min: 1 },
      { kind: "number", key: "u0", label: "Nominal voltage U₀", unit: "V", default: 230, decimals: 0, min: 1 },
    ],
    compute: (v) => {
      const mult = n(v.type);
      const trip = mult * n(v.in);
      const zsTab = trip > 0 ? n(v.u0) / trip : Infinity;
      return [
        { label: "Instantaneous trip current Iₐ", value: `${fmt(trip, 0)} A`, hint: `${fmt(mult, 0)} × ${fmt(n(v.in), 0)} A` },
        { label: "Max Zs (from U₀ ÷ Iₐ)", value: `${fmt(zsTab, 2)} Ω`, good: true, hint: "compare with BS 7671 Table 41.3" },
        { label: "Max Zs when tested at ambient (×0.8)", value: `${fmt(zsTab * 0.8, 2)} Ω`, hint: "GN3 rule-of-thumb temperature correction" },
      ];
    },
  },
  {
    id: "adiabatic",
    name: "Adiabatic",
    blurb: "Minimum CPC cross-section for a fault. Enter the k factor for your conductor/insulation from the BS 7671 table (e.g. 115 for a 70°C thermoplastic copper CPC, 143 for 90°C thermosetting).",
    ref: "BS 7671 reg 543.1.3 · S = √(I²·t) ÷ k",
    fields: [
      { kind: "number", key: "i", label: "Fault current I", unit: "A", default: 800, decimals: 0, min: 0 },
      { kind: "number", key: "t", label: "Disconnection time t", unit: "s", default: 0.4, decimals: 2, min: 0 },
      { kind: "number", key: "k", label: "k factor", default: 115, decimals: 0, min: 1, hint: "BS 7671 Tables 54.2–54.6 for your conductor + insulation" },
    ],
    compute: (v) => {
      const k = n(v.k);
      const sVal = k > 0 ? Math.sqrt(n(v.i) * n(v.i) * n(v.t)) / k : Infinity;
      return [
        { label: "Minimum CPC size S", value: `${fmt(sVal, 2)} mm²`, good: true, hint: "√(I²·t) ÷ k" },
        { label: "Next step", value: "Use the next standard size ≥ S", hint: "and check it's ≥ any CPC required by the wiring system" },
      ];
    },
  },
  {
    id: "conduit-fill",
    name: "Conduit & trunking fill",
    blurb: "Space-factor check: total cable cross-section against the recommended fill of the containment (≈45% trunking, ≈40% conduit). For accurate runs, use the On-Site Guide cable/containment factor tables.",
    ref: "IET On-Site Guide App F · space factor",
    fields: [
      { kind: "number", key: "dia", label: "Cable overall Ø", unit: "mm", default: 4.5, decimals: 1, min: 0 },
      { kind: "number", key: "count", label: "Number of cables", default: 6, decimals: 0, min: 0 },
      {
        kind: "select", key: "type", label: "Containment", default: "trunking",
        options: [{ value: "trunking", label: "Trunking (≈45%)" }, { value: "conduit", label: "Conduit (≈40%)" }],
      },
      { kind: "number", key: "area", label: "Containment internal area", unit: "mm²", default: 1250, decimals: 0, min: 0 },
    ],
    compute: (v) => {
      const cableArea = n(v.count) * (Math.PI / 4) * n(v.dia) * n(v.dia);
      const factor = s(v.type) === "conduit" ? 0.4 : 0.45;
      const allowed = factor * n(v.area);
      const fillPct = n(v.area) > 0 ? (cableArea / n(v.area)) * 100 : Infinity;
      return [
        { label: "Cable cross-section", value: `${fmt(cableArea, 0)} mm²`, hint: `${fmt(n(v.count), 0)} × π/4 × Ø²` },
        { label: "Fill", value: `${fmt(fillPct, 1)} %`, hint: `guide ${fmt(factor * 100, 0)} %` },
        cableArea <= allowed
          ? { label: "Within space factor", value: `OK (≤ ${fmt(allowed, 0)} mm²)`, good: true }
          : { label: "Over space factor", value: `Too full (> ${fmt(allowed, 0)} mm²)`, warn: true, hint: "Use larger containment or fewer cables" },
      ];
    },
  },
  {
    id: "load-diversity",
    name: "Load / diversity",
    blurb: "Apply the diversity allowance (from the On-Site Guide table for the installation type) to the connected load to get the assessed maximum demand.",
    ref: "IET On-Site Guide App A · demand = connected load × allowance",
    fields: [
      { kind: "number", key: "load", label: "Connected load", unit: "A", default: 100, decimals: 1, min: 0 },
      { kind: "number", key: "div", label: "Diversity allowance applied", unit: "%", default: 60, decimals: 0, min: 0, hint: "from OSG Table A1 for the load type" },
    ],
    compute: (v) => {
      const demand = (n(v.load) * n(v.div)) / 100;
      return [
        { label: "Assessed maximum demand", value: `${fmt(demand, 1)} A`, good: true, hint: `${fmt(n(v.load), 1)} A × ${fmt(n(v.div), 0)}%` },
      ];
    },
  },
  {
    id: "r1-r2",
    name: "R1+R2 expected",
    blurb: "Expected line + CPC resistance to sanity-check your continuity reading. Enter the per-metre resistance (mΩ/m) for each conductor from the On-Site Guide table; add the operating-temp multiplier if the circuit is warm.",
    ref: "IET On-Site Guide App I · (r1 + r2) × length",
    fields: [
      { kind: "number", key: "rline", label: "Line mΩ/m", default: 7.41, decimals: 2, min: 0, hint: "OSG Table I1 for the line CSA" },
      { kind: "number", key: "rcpc", label: "CPC mΩ/m", default: 12.1, decimals: 2, min: 0, hint: "OSG Table I1 for the CPC CSA" },
      { kind: "number", key: "len", label: "Run length", unit: "m", default: 25, decimals: 1, min: 0 },
      {
        kind: "select", key: "temp", label: "Temperature", default: "1",
        options: [{ value: "1", label: "At 20°C (measured cold)" }, { value: "1.2", label: "At operating temp (×1.20)" }],
      },
    ],
    compute: (v) => {
      const r = ((n(v.rline) + n(v.rcpc)) * n(v.len) * n(v.temp)) / 1000;
      return [
        { label: "Expected R1+R2", value: `${fmt(r, 3)} Ω`, good: true, hint: `(${fmt(n(v.rline), 2)} + ${fmt(n(v.rcpc), 2)}) mΩ/m × ${fmt(n(v.len), 1)} m` },
      ];
    },
  },
  {
    id: "rcd-time",
    name: "RCD disconnection time",
    blurb: "Maximum permitted trip times for the RCD test currents (regulatory limits).",
    ref: "BS 7671 reg 411.3.3 / Table 3A · 30 mA RCD for additional protection",
    fields: [
      {
        kind: "select", key: "type", label: "RCD type", default: "general",
        options: [{ value: "general", label: "General (non-delayed)" }, { value: "s", label: "Type S (selective)" }],
      },
      {
        kind: "select", key: "idn", label: "Rated IΔn", default: "30",
        options: [{ value: "30", label: "30 mA" }, { value: "100", label: "100 mA" }, { value: "300", label: "300 mA" }],
      },
    ],
    compute: (v) => {
      const gen = s(v.type) === "general";
      return [
        { label: "At ½ IΔn", value: "No trip", hint: "must NOT operate" },
        { label: "At IΔn", value: gen ? "≤ 300 ms" : "130–500 ms", good: true },
        { label: "At 5 × IΔn", value: gen ? "≤ 40 ms" : "50–150 ms", hint: "30 mA RCD, additional protection" },
        { label: "Test button", value: "Operates", hint: "confirms the mechanism" },
      ];
    },
  },
  {
    id: "lighting",
    name: "Lighting (lux / lumen)",
    blurb: "Lumen method → how many luminaires for the target lux.",
    ref: "Lumen method · N = (E × A) ÷ (F × UF × MF)",
    fields: [
      { kind: "number", key: "lux", label: "Target illuminance E", unit: "lux", default: 300, decimals: 0, min: 0 },
      { kind: "number", key: "area", label: "Room area A", unit: "m²", default: 40, decimals: 1, min: 0 },
      { kind: "number", key: "lumens", label: "Lumens per luminaire F", unit: "lm", default: 3200, decimals: 0, min: 0 },
      { kind: "number", key: "uf", label: "Utilisation factor UF", default: 0.6, decimals: 2, min: 0 },
      { kind: "number", key: "mf", label: "Maintenance factor MF", default: 0.8, decimals: 2, min: 0 },
    ],
    compute: (v) => {
      const denom = n(v.lumens) * n(v.uf) * n(v.mf);
      const exact = denom > 0 ? (n(v.lux) * n(v.area)) / denom : Infinity;
      const count = Number.isFinite(exact) ? Math.ceil(exact) : 0;
      return [
        { label: "Luminaires (exact)", value: fmt(exact, 2), hint: "(E × A) ÷ (F × UF × MF)" },
        { label: "Luminaires needed", value: `${count}`, good: true, hint: "rounded up — arrange in an even grid" },
      ];
    },
  },
];

export function getCalculator(id: string): Calculator | undefined {
  return CALCULATORS.find((c) => c.id === id);
}
