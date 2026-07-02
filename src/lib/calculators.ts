/**
 * Electrician's on-site calculators (WEB-310). Pure logic + BS 7671 / IET On-Site
 * Guide reference values, kept client-safe and data-driven so one UI renders every
 * calculator (and the mobile app can mirror the same specs — SPT-474).
 *
 * The embedded tables are the common single-phase, 70°C thermoplastic (PVC), copper
 * cases with the installation method stated. They're decision aids — the certifying
 * electrician confirms against the current BS 7671 for the actual install conditions.
 */

export type CalcField =
  | { kind: "number"; key: string; label: string; unit?: string; default: number; decimals?: number; min?: number }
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

// ---- shared reference data -------------------------------------------------

const CSA_ORDER = ["1.0", "1.5", "2.5", "4", "6", "10", "16", "25", "35", "50"];
const CSA_OPTIONS = CSA_ORDER.map((v) => ({ value: v, label: `${v} mm²` }));
const STD_CSA = [1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95];

// Voltage drop — mV/A/m, single-phase, 70°C thermoplastic, copper (BS 7671 Table 4D2B).
const MVAM: Record<string, number> = {
  "1.0": 44, "1.5": 29, "2.5": 18, "4": 11, "6": 7.3, "10": 4.4, "16": 2.8, "25": 1.75, "35": 1.25, "50": 0.93,
};

// Conductor resistance mΩ/m at 20°C, copper (IET On-Site Guide Table I1).
const MOHM_PER_M: Record<string, number> = {
  "1.0": 18.1, "1.5": 12.1, "2.5": 7.41, "4": 4.61, "6": 3.08, "10": 1.83, "16": 1.15, "25": 0.727, "35": 0.524, "50": 0.387,
};

// Current-carrying capacity (A), single-phase, 70°C thermoplastic, copper —
// reference methods A (enclosed in insulated wall), B (in conduit on a wall),
// C (clipped direct). Representative of BS 7671 Table 4D2A.
const CAPACITY: Record<string, { A: number; B: number; C: number }> = {
  "1.0": { A: 11, B: 14, C: 16 },
  "1.5": { A: 14, B: 18, C: 20 },
  "2.5": { A: 18.5, B: 24, C: 27 },
  "4": { A: 25, B: 31, C: 37 },
  "6": { A: 32, B: 40, C: 47 },
  "10": { A: 43, B: 54, C: 64 },
  "16": { A: 57, B: 73, C: 85 },
  "25": { A: 75, B: 95, C: 112 },
  "35": { A: 92, B: 117, C: 138 },
  "50": { A: 110, B: 141, C: 168 },
};

// ---- helpers ---------------------------------------------------------------

const n = (v: number | string): number => (typeof v === "number" ? v : parseFloat(v) || 0);
const s = (v: number | string): string => String(v);
function fmt(x: number, dp = 2): string {
  if (!Number.isFinite(x)) return "—";
  return x.toLocaleString("en-GB", { maximumFractionDigits: dp, minimumFractionDigits: 0 });
}
function nextStd(x: number): number {
  return STD_CSA.find((c) => c >= x) ?? STD_CSA[STD_CSA.length - 1];
}

// ---- the calculators -------------------------------------------------------

export const CALCULATORS: Calculator[] = [
  {
    id: "cable-size",
    name: "Cable size",
    blurb: "Design current + correction factors → the smallest copper cable that can carry it.",
    ref: "BS 7671 Appendix 4, Table 4D2A · 70°C thermoplastic, copper",
    fields: [
      { kind: "number", key: "ib", label: "Design current Ib", unit: "A", default: 32, decimals: 1, min: 0 },
      {
        kind: "select", key: "method", label: "Reference method", default: "C",
        options: [
          { value: "A", label: "A — enclosed in insulated wall" },
          { value: "B", label: "B — in conduit on a wall" },
          { value: "C", label: "C — clipped direct" },
        ],
      },
      { kind: "number", key: "ca", label: "Ambient temp factor Ca", default: 1, decimals: 2, min: 0 },
      { kind: "number", key: "cg", label: "Grouping factor Cg", default: 1, decimals: 2, min: 0 },
      { kind: "number", key: "ci", label: "Thermal insulation factor Ci", default: 1, decimals: 2, min: 0 },
    ],
    compute: (v) => {
      const ib = n(v.ib);
      const factors = n(v.ca) * n(v.cg) * n(v.ci);
      const it = factors > 0 ? ib / factors : Infinity;
      const method = s(v.method) as "A" | "B" | "C";
      const pick = CSA_ORDER.find((k) => CAPACITY[k][method] >= it);
      return [
        { label: "Required capacity It", value: `${fmt(it, 1)} A`, hint: "Ib ÷ (Ca·Cg·Ci)" },
        pick
          ? { label: "Minimum cable size", value: `${pick} mm²`, good: true, hint: `${fmt(CAPACITY[pick][method])} A tabulated (method ${method})` }
          : { label: "Minimum cable size", value: "> 50 mm²", warn: true, hint: "Beyond this table — size from full BS 7671 tables" },
      ];
    },
  },
  {
    id: "voltage-drop",
    name: "Voltage drop",
    blurb: "mV/A/m × length × current → volts dropped and % against the limit.",
    ref: "BS 7671 Table 4D2B · single-phase, 70°C thermoplastic, copper",
    fields: [
      { kind: "select", key: "csa", label: "Conductor size", default: "2.5", options: CSA_OPTIONS },
      { kind: "number", key: "ib", label: "Current Ib", unit: "A", default: 20, decimals: 1, min: 0 },
      { kind: "number", key: "len", label: "Run length", unit: "m", default: 25, decimals: 1, min: 0 },
      {
        kind: "select", key: "phase", label: "System", default: "1",
        options: [{ value: "1", label: "Single-phase 230 V" }, { value: "3", label: "Three-phase 400 V" }],
      },
      {
        kind: "select", key: "limit", label: "Limit", default: "5",
        options: [{ value: "3", label: "3% — lighting" }, { value: "5", label: "5% — power" }],
      },
    ],
    compute: (v) => {
      const three = s(v.phase) === "3";
      const mvam = (MVAM[s(v.csa)] ?? 0) * (three ? 0.866 : 1);
      const vd = (mvam * n(v.ib) * n(v.len)) / 1000;
      const un = three ? 400 : 230;
      const pct = (vd / un) * 100;
      const limit = n(v.limit);
      const limitV = (limit / 100) * un;
      return [
        { label: "Voltage drop", value: `${fmt(vd, 2)} V` },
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
    blurb: "Protective device → maximum earth-loop impedance for disconnection.",
    ref: "BS 7671 Table 41.3 · BS EN 60898 MCBs, U0 = 230 V, 0.4 s",
    fields: [
      {
        kind: "select", key: "type", label: "MCB type", default: "B",
        options: [
          { value: "B", label: "Type B (5 × In)" },
          { value: "C", label: "Type C (10 × In)" },
          { value: "D", label: "Type D (20 × In)" },
        ],
      },
      { kind: "number", key: "in", label: "Rating In", unit: "A", default: 32, decimals: 0, min: 1 },
    ],
    compute: (v) => {
      const mult = { B: 5, C: 10, D: 20 }[s(v.type) as "B" | "C" | "D"];
      const iA = n(v.in);
      const trip = mult * iA;
      const zsTab = trip > 0 ? 230 / trip : Infinity;
      return [
        { label: "Trip current (instantaneous)", value: `${fmt(trip, 0)} A`, hint: `${mult} × ${fmt(iA, 0)} A` },
        { label: "Max Zs (tabulated)", value: `${fmt(zsTab, 2)} Ω`, good: true, hint: "230 ÷ trip current" },
        { label: "Max Zs when tested (≈0.8×)", value: `${fmt(zsTab * 0.8, 2)} Ω`, hint: "Rule-of-thumb temperature correction" },
      ];
    },
  },
  {
    id: "adiabatic",
    name: "Adiabatic",
    blurb: "√(I²t) ÷ k → minimum CPC cross-section for the fault.",
    ref: "BS 7671 reg 543.1.3",
    fields: [
      { kind: "number", key: "i", label: "Fault current I", unit: "A", default: 800, decimals: 0, min: 0 },
      { kind: "number", key: "t", label: "Disconnection time t", unit: "s", default: 0.4, decimals: 2, min: 0 },
      {
        kind: "select", key: "k", label: "Conductor (k factor)", default: "115",
        options: [
          { value: "115", label: "Copper, 70°C thermoplastic (k 115)" },
          { value: "143", label: "Copper, 90°C thermosetting (k 143)" },
          { value: "76", label: "Aluminium, 70°C (k 76)" },
          { value: "54", label: "Steel (k 54)" },
        ],
      },
    ],
    compute: (v) => {
      const k = n(v.k);
      const sVal = k > 0 ? Math.sqrt(n(v.i) * n(v.i) * n(v.t)) / k : Infinity;
      return [
        { label: "Minimum CPC size S", value: `${fmt(sVal, 2)} mm²`, hint: "√(I²·t) ÷ k" },
        { label: "Next standard size", value: `${fmt(nextStd(sVal))} mm²`, good: true },
      ];
    },
  },
  {
    id: "conduit-fill",
    name: "Conduit & trunking fill",
    blurb: "Cable cross-section against the containment space factor.",
    ref: "IET space factors · 45% trunking, 40% conduit",
    fields: [
      { kind: "number", key: "dia", label: "Cable overall Ø", unit: "mm", default: 4.5, decimals: 1, min: 0 },
      { kind: "number", key: "count", label: "Number of cables", default: 6, decimals: 0, min: 0 },
      {
        kind: "select", key: "type", label: "Containment", default: "trunking",
        options: [{ value: "trunking", label: "Trunking (45% space factor)" }, { value: "conduit", label: "Conduit (40% space factor)" }],
      },
      { kind: "number", key: "area", label: "Containment internal area", unit: "mm²", default: 1250, decimals: 0, min: 0 },
    ],
    compute: (v) => {
      const cableArea = n(v.count) * (Math.PI / 4) * n(v.dia) * n(v.dia);
      const factor = s(v.type) === "conduit" ? 0.4 : 0.45;
      const allowed = factor * n(v.area);
      const fillPct = n(v.area) > 0 ? (cableArea / n(v.area)) * 100 : Infinity;
      const ok = cableArea <= allowed;
      return [
        { label: "Cable cross-section", value: `${fmt(cableArea, 0)} mm²`, hint: `${fmt(n(v.count), 0)} × π/4 × Ø²` },
        { label: "Fill", value: `${fmt(fillPct, 1)} %`, hint: `Allowed ${fmt(factor * 100, 0)} %` },
        ok
          ? { label: "Within space factor", value: `OK (≤ ${fmt(allowed, 0)} mm²)`, good: true }
          : { label: "Over space factor", value: `Too full (> ${fmt(allowed, 0)} mm²)`, warn: true, hint: "Use larger containment or fewer cables" },
      ];
    },
  },
  {
    id: "load-diversity",
    name: "Load / diversity",
    blurb: "Connected load × diversity → assessed maximum demand.",
    ref: "IET On-Site Guide Appendix A",
    fields: [
      { kind: "number", key: "load", label: "Connected load", unit: "A", default: 100, decimals: 1, min: 0 },
      { kind: "number", key: "div", label: "Diversity applied", unit: "%", default: 60, decimals: 0, min: 0 },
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
    blurb: "Expected line + CPC resistance to sanity-check your test results.",
    ref: "IET On-Site Guide Table I1 · copper at 20°C",
    fields: [
      { kind: "select", key: "line", label: "Line conductor", default: "2.5", options: CSA_OPTIONS },
      { kind: "select", key: "cpc", label: "CPC conductor", default: "1.5", options: CSA_OPTIONS },
      { kind: "number", key: "len", label: "Run length", unit: "m", default: 25, decimals: 1, min: 0 },
      {
        kind: "select", key: "temp", label: "Temperature", default: "1",
        options: [{ value: "1", label: "At 20°C (measured cold)" }, { value: "1.2", label: "At operating temp (×1.20)" }],
      },
    ],
    compute: (v) => {
      const rLine = MOHM_PER_M[s(v.line)] ?? 0;
      const rCpc = MOHM_PER_M[s(v.cpc)] ?? 0;
      const r = ((rLine + rCpc) * n(v.len) * n(v.temp)) / 1000;
      return [
        { label: "Expected R1+R2", value: `${fmt(r, 3)} Ω`, good: true, hint: `(${fmt(rLine, 2)} + ${fmt(rCpc, 2)}) mΩ/m × ${fmt(n(v.len), 1)} m` },
      ];
    },
  },
  {
    id: "rcd-time",
    name: "RCD disconnection time",
    blurb: "Maximum permitted trip times for the RCD test currents.",
    ref: "BS 7671 / On-Site Guide Table 3A",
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
        { label: "At ½ IΔn", value: "No trip", hint: "Must NOT operate" },
        { label: "At IΔn", value: gen ? "≤ 300 ms" : "130–500 ms", good: true },
        { label: "At 5 × IΔn", value: gen ? "≤ 40 ms" : "50–150 ms" },
        { label: "Test button", value: "Operates", hint: "Confirms the mechanism" },
      ];
    },
  },
  {
    id: "lighting",
    name: "Lighting (lux / lumen)",
    blurb: "Lumen method → how many luminaires for the target lux.",
    ref: "Lumen method (Scaddan, Ch 10)",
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
        { label: "Luminaires needed", value: `${count}`, good: true, hint: "Rounded up — arrange in an even grid" },
      ];
    },
  },
];

export function getCalculator(id: string): Calculator | undefined {
  return CALCULATORS.find((c) => c.id === id);
}
