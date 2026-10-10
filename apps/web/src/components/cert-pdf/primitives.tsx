/**
 * Shared print-form primitives for the official certificate documents (WEB-427).
 *
 * These render the *statutory print artifact* — a faithful reproduction of the real
 * BS 7671 / MCS / IET model forms — so, unlike the app canvas (CLAUDE.md #1/#7),
 * boxed grids, ruled tables and hairline borders are correct here. Documents stay
 * LIGHT (#14): fixed black-on-white, greyscale rules, no theme tokens.
 *
 * Pure server components (no interactivity) — the only client island on the page is
 * <PrintControls/>.
 */
import { Fragment, type ReactNode } from "react";

export type Row = Record<string, unknown>;

const NBSP = " ";

export function S(v: unknown): string {
  return v == null ? "" : String(v);
}

/** Long date (real forms spell the month) — blank where absent, never "—". */
export function fmtDate(v: unknown): string {
  const s = S(v).trim();
  if (!s) return "";
  const d = new Date(s);
  return Number.isNaN(d.getTime())
    ? s
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** The A4 sheet. Multiple stack; each `<FormSheet>` starts on a fresh printed page.
 *  `landscape` prints this sheet on a LANDSCAPE page (WEB-443) — used for the wide
 *  schedule tables (Generic Schedule of Test Results, PAT test record) that clip in
 *  portrait. The `.schedule-page` class targets the named `@page scheduleLand` in
 *  globals.css; on screen it widens the sheet so the preview matches the print. */
export function FormSheet({
  children,
  first,
  landscape,
}: {
  children: ReactNode;
  first?: boolean;
  landscape?: boolean;
}) {
  return (
    <section
      className={`mx-auto w-full bg-white px-8 py-7 text-[#111] shadow-sm print:max-w-none print:px-6 print:py-5 print:shadow-none ${
        landscape ? "schedule-page max-w-[1120px]" : "max-w-[840px]"
      }`}
      style={first ? undefined : { breakBefore: "page" }}
    >
      {children}
    </section>
  );
}

/** Title block: contractor identity (+ optional logo) left, form title + serial right.
 *  The identity cell shows the full company block (WEB-443): business name, then address,
 *  phone · email and company registration number stacked beneath it. The logo tile is a
 *  plain square (no radius) — a print artifact, not app chrome. */
export function TitleBlock({
  title,
  standard,
  formRef,
  business,
  logoUrl,
  phone,
  email,
  companyNumber,
  address,
  serial,
  brand,
}: {
  title: string;
  standard: string;
  formRef: string;
  business: string;
  logoUrl?: string | null;
  phone?: string;
  email?: string;
  companyNumber?: string;
  address?: string;
  serial?: string;
  brand: string;
}) {
  const contact = [phone, email].map((s) => S(s).trim()).filter(Boolean).join("  ·  ");
  const subLines = [
    S(address).trim(),
    contact,
    S(companyNumber).trim() ? `Company reg. no. ${S(companyNumber).trim()}` : "",
  ].filter(Boolean);
  return (
    <div className="border-2 border-gray-800">
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 border-r border-gray-800 px-3 py-2.5">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 object-contain" />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold leading-tight">{business || "Contractor"}</p>
            {subLines.length ? (
              <div className="mt-0.5 space-y-[1px] text-[8px] leading-tight text-gray-600">
                {subLines.map((l, i) => (
                  <p key={i} className="break-words">
                    {l}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex w-[46%] shrink-0 flex-col justify-center px-3 py-2 text-right">
          <p className="text-[13px] font-extrabold uppercase leading-tight tracking-tight" style={{ color: brand }}>
            {title}
          </p>
          <p className="text-[8px] font-medium uppercase tracking-wide text-gray-600">{standard}</p>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-gray-800 bg-gray-100 px-3 py-1">
        <span className="text-[8px] font-medium uppercase tracking-wide text-gray-600">{formRef}</span>
        <span className="text-[9px] font-semibold">
          Serial / Certificate No.&nbsp;&nbsp;
          <span className="font-bold">{serial || NBSP}</span>
        </span>
      </div>
    </div>
  );
}

/** A dark section bar heading (Section A, B …). */
export function SectionBar({ letter, title }: { letter?: string; title: string }) {
  return (
    <div data-cert-bar className="mt-3 flex items-center gap-2 bg-gray-800 px-2 py-[3px] text-white">
      {letter ? (
        <span className="flex h-[15px] w-[15px] items-center justify-center rounded-sm bg-white/20 text-[9px] font-bold">
          {letter}
        </span>
      ) : null}
      <span className="text-[10px] font-bold uppercase tracking-wide">{title}</span>
    </div>
  );
}

/** A ruled row of labelled cells. `top` draws the top rule (use on the first row
 *  under a SectionBar); subsequent rows share the divider above. */
export function GridRow({ children, top }: { children: ReactNode; top?: boolean }) {
  return (
    <div className={`flex divide-x divide-gray-400 border-x border-b border-gray-400 ${top ? "border-t" : ""}`}>
      {children}
    </div>
  );
}

/** One labelled box inside a GridRow. Empty → blank box (never "—"). */
export function Cell({
  label,
  value,
  grow = 1,
  mono,
  strong,
  center,
}: {
  label: string;
  value?: unknown;
  grow?: number;
  mono?: boolean;
  strong?: boolean;
  center?: boolean;
}) {
  const v = S(value).trim();
  return (
    <div className="min-w-0 px-1.5 py-[3px]" style={{ flex: grow }}>
      <div className="text-[7.5px] font-semibold uppercase leading-tight tracking-wide text-gray-500">{label}</div>
      <div
        className={`min-h-[14px] break-words text-[10px] leading-snug ${strong ? "font-semibold" : ""} ${
          center ? "text-center" : ""
        } ${mono ? "font-mono tabular-nums" : ""}`}
      >
        {v || NBSP}
      </div>
    </div>
  );
}

/** A full-width free-text block (extent, limitations, comments). */
export function TextBlock({ label, value, minH = 34 }: { label: string; value?: unknown; minH?: number }) {
  const v = S(value).trim();
  return (
    <div className="border-x border-b border-gray-400 px-1.5 py-[3px]">
      <div className="text-[7.5px] font-semibold uppercase leading-tight tracking-wide text-gray-500">{label}</div>
      <div className="whitespace-pre-wrap break-words text-[10px] leading-snug" style={{ minHeight: minH }}>
        {v || NBSP}
      </div>
    </div>
  );
}

/** A tick option (New / Addition / Alteration; Yes / No). */
export function Tick({ label, checked }: { label: string; checked?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 text-[9.5px]">
      <span className="flex h-[11px] w-[11px] items-center justify-center border border-gray-700 text-[9px] font-bold leading-none">
        {checked ? "✓" : NBSP}
      </span>
      {label}
    </span>
  );
}

/** The SATISFACTORY / UNSATISFACTORY assessment box (EICR Section). */
export function AssessmentBox({ outcome }: { outcome: string | null }) {
  const sat = outcome === "satisfactory";
  const unsat = outcome === "unsatisfactory";
  return (
    <div className="flex items-stretch border-x border-b border-gray-400">
      <div className="flex flex-1 items-center px-1.5 py-1.5 text-[9px] font-semibold uppercase text-gray-600">
        Overall assessment of the installation in terms of its suitability for continued use
      </div>
      <div className={`flex w-[38%] items-center justify-center gap-1.5 border-l border-gray-400 px-2 py-1.5 ${sat ? "bg-gray-100" : ""}`}>
        <span className="flex h-[13px] w-[13px] items-center justify-center border border-gray-800 text-[10px] font-bold leading-none">
          {sat ? "✓" : NBSP}
        </span>
        <span className="text-[11px] font-bold uppercase">Satisfactory</span>
      </div>
      <div className={`flex w-[38%] items-center justify-center gap-1.5 border-l border-gray-400 px-2 py-1.5 ${unsat ? "bg-gray-100" : ""}`}>
        <span className="flex h-[13px] w-[13px] items-center justify-center border border-gray-800 text-[10px] font-bold leading-none">
          {unsat ? "✓" : NBSP}
        </span>
        <span className="text-[11px] font-bold uppercase">Unsatisfactory</span>
      </div>
    </div>
  );
}

export type Col = { key: string; label: string; w?: string; center?: boolean; group?: string; no?: number };

/** A ruled schedule table (schedule of inspections / circuit details & test results /
 *  appliance register). `minRows` pads with blank ruled rows so short schedules still
 *  read as a form. Cells render blank (never "—") where a value is absent.
 *
 *  When any column carries a `group`, a two-tier header renders: a top row of spanning
 *  group bands (e.g. "Protective device", "Conductor details") over the column labels —
 *  faithful to the BS 7671 Generic Schedule of Test Results. `no` prints the form's
 *  small column number in the header cell. */
export function ScheduleTable({
  columns,
  rows,
  minRows = 0,
  cellRender,
  rowPart,
}: {
  columns: Col[];
  rows: Row[];
  minRows?: number;
  cellRender?: (row: Row, col: Col) => ReactNode;
  /** Capture's step-through: tags real rows with the part they belong to (CertPart). */
  rowPart?: (index: number) => string;
}) {
  const pad = Math.max(0, minRows - rows.length);
  const body = [...rows, ...Array.from({ length: pad }, () => ({}) as Row)];
  const grouped = columns.some((c) => c.group);

  // Build the top band: consecutive columns sharing a `group` merge into one spanning
  // cell; ungrouped columns get a cell that spans both header rows.
  const bands: { label: string; span: number; grouped: boolean }[] = [];
  if (grouped) {
    for (const c of columns) {
      const g = c.group ?? "";
      const prev = bands[bands.length - 1];
      if (g && prev && prev.grouped && prev.label === g) prev.span += 1;
      else bands.push({ label: g, span: 1, grouped: Boolean(g) });
    }
  }

  const thBase =
    "border border-gray-500 bg-gray-100 px-1 py-[3px] text-center align-middle font-semibold leading-tight tracking-tight break-words [overflow-wrap:anywhere]";

  // Deterministic column widths (WEB-443): `table-layout: fixed` + an explicit <colgroup>
  // keeps every cell inside its column so content wraps and no border is broken — even
  // with a two-tier grouped header (colSpan/rowSpan would otherwise skew a fixed layout).
  // Columns without an explicit `w` share the leftover width evenly.
  const usedPct = columns.reduce((s, c) => s + (c.w ? parseFloat(c.w) : 0), 0);
  const autoCount = columns.filter((c) => !c.w).length;
  const autoW = autoCount ? `${Math.max(0, (100 - usedPct) / autoCount).toFixed(3)}%` : undefined;

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full table-fixed border-collapse text-[8px]">
        <colgroup>
          {columns.map((c) => (
            <col key={c.key} style={{ width: c.w ?? autoW }} />
          ))}
        </colgroup>
        <thead>
          {grouped ? (
            <tr>
              {bands.map((b, i) =>
                b.grouped ? (
                  <th key={i} colSpan={b.span} className={thBase}>
                    {b.label}
                  </th>
                ) : (
                  <th key={i} rowSpan={2} className={thBase} style={colWidth(columns, bands, i)}>
                    <HeaderLabel col={firstColOfBand(columns, bands, i)} />
                  </th>
                ),
              )}
            </tr>
          ) : null}
          <tr>
            {columns.map((c) =>
              grouped && !c.group ? null : (
                <th key={c.key} className={thBase} style={c.w ? { width: c.w } : undefined}>
                  <HeaderLabel col={c} />
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {body.map((row, i) => (
            <tr key={i} data-cert-part={rowPart && i < rows.length ? rowPart(i) : undefined}>
              {columns.map((c) => {
                const rendered = cellRender ? cellRender(row, c) : S(row[c.key]);
                const empty = rendered === "" || rendered == null;
                return (
                  <td
                    key={c.key}
                    className={`border border-gray-400 px-1 py-[3px] align-middle leading-snug break-words [overflow-wrap:anywhere] ${
                      c.center ? "text-center" : ""
                    }`}
                  >
                    {empty ? NBSP : rendered}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HeaderLabel({ col }: { col: Col }) {
  return (
    <span className="uppercase">
      {col.label}
      {col.no != null ? <sup className="ml-0.5 font-normal normal-case text-gray-500">{col.no}</sup> : null}
    </span>
  );
}

// Helpers for the ungrouped (rowSpan=2) band cells: locate the single column a band covers.
function firstColOfBand(columns: Col[], bands: { span: number }[], bandIndex: number): Col {
  let idx = 0;
  for (let i = 0; i < bandIndex; i++) idx += bands[i].span;
  return columns[idx];
}
function colWidth(columns: Col[], bands: { span: number }[], bandIndex: number) {
  const c = firstColOfBand(columns, bands, bandIndex);
  return c.w ? { width: c.w } : undefined;
}

/**
 * Marks a stretch of a form as one part of Capture's step-through check (lib/capture
 * buildCards ids: installation, supply, circuit:<n>, circuits-empty, observations).
 * A plain block wrapper with a data attribute — it changes nothing on the printout.
 * A part can be marked in more than one place on the form.
 */
export function CertPart({ id, children }: { id: string; children: ReactNode }) {
  return <div data-cert-part={id}>{children}</div>;
}

/* ----------------------------------------------------------------------------
 * Inspection schedules (Schedule of Inspections / Condition Report Inspection
 * Schedule). Section rows (bold title) group numbered inspection items; the
 * Outcome column renders as a blank box — a real blank form shows empty outcome
 * cells (we don't store per-item outcomes). Faithful to BS 7671 model forms.
 * ------------------------------------------------------------------------- */
export type InspItem = { no?: string; text: string; bold?: boolean; bullet?: boolean };
export type InspSection = { no: string; title: string; items: InspItem[] };

export function InspectionScheduleTable({
  sections,
  outcomeHeader,
}: {
  sections: InspSection[];
  outcomeHeader: ReactNode;
}) {
  const th =
    "border border-gray-500 bg-gray-100 px-1.5 py-[3px] text-center align-middle font-bold uppercase leading-tight";
  return (
    <table className="w-full border-collapse text-[8.5px]">
      <thead>
        <tr>
          <th className={`${th} w-[9%]`}>Item No</th>
          <th className={th}>Description</th>
          <th className={`${th} w-[16%]`}>{outcomeHeader}</th>
        </tr>
      </thead>
      <tbody>
        {sections.map((s) => (
          <Fragment key={s.no}>
            <tr>
              <td className="border border-gray-400 bg-gray-100 px-1.5 py-[3px] text-center align-top font-bold">
                {s.no}
              </td>
              <td className="border border-gray-400 bg-gray-100 px-1.5 py-[3px] font-bold uppercase leading-snug">
                {s.title}
              </td>
              <td className="border border-gray-400" />
            </tr>
            {s.items.map((it, i) => (
              <tr key={`${s.no}-${i}`}>
                <td className="border border-gray-400 px-1.5 py-[3px] text-center align-top">{it.no ?? NBSP}</td>
                <td
                  className={`border border-gray-400 px-1.5 py-[3px] leading-snug ${it.bold ? "font-semibold" : ""} ${
                    it.bullet ? "pl-3" : ""
                  }`}
                >
                  {it.bullet ? "• " : ""}
                  {it.text}
                </td>
                <td className="border border-gray-400" />
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

/** The EICR Condition Report Inspection Schedule OUTCOMES key (the coded legend
 *  printed above the schedule). */
export function OutcomeKey() {
  const items: [string, string][] = [
    ["Acceptable condition", "✓"],
    ["Unacceptable condition", "C1 / C2"],
    ["Improvement recommended", "C3"],
    ["Further investigation", "FI"],
    ["Not verified", "N/V"],
    ["Limitation", "LIM"],
    ["Not applicable", "N/A"],
  ];
  return (
    <div className="border border-gray-500 bg-gray-100 px-1.5 py-1">
      <span className="text-[8px] font-bold uppercase tracking-wide text-gray-700">Outcomes&nbsp;&nbsp;</span>
      {items.map(([label, code], i) => (
        <span key={label} className="text-[8.5px] text-gray-700">
          {i > 0 ? " · " : ""}
          {label} <span className="font-bold">{code}</span>
        </span>
      ))}
    </div>
  );
}

/** A role's drawn signature (the phone app's `signatures` jsonb, SPT-292 — the web
 *  signs into the same slots, lib/cert-signature), if there is one. */
export function signatureOf(r: Row, role: "inspector" | "installer" | "designer" | "authoriser"): string | undefined {
  const all = r.signatures;
  const v = all && typeof all === "object" ? (all as Record<string, unknown>)[role] : undefined;
  return typeof v === "string" && /^data:image\/(png|jpe?g);base64,/.test(v) ? v : undefined;
}

/** The date beside the inspector's signature: the day they signed, else the inspection's. */
export function inspectorSignedOn(r: Row): string {
  return fmtDate(S(r.inspector_signature_date).trim() || r.date_of_inspection);
}

/** A drawn signature sitting on its line; blank (the line alone) when there isn't one. */
function SigMark({ src }: { src?: string }) {
  if (!src) return <>{NBSP}</>;
  // eslint-disable-next-line @next/next/no-img-element -- an inline data URL on a print document
  return <img src={src} alt="Signature" className="inline-block h-auto max-h-[26px] w-auto max-w-[130px] align-bottom" />;
}

/** One inline "Signature: ___ Date: ___ Name (IN BLOCK LETTERS): ___ [role]" line —
 *  the EIC signatory rows (Designer / Constructor / Inspector). */
export function SigLine({ role, name, date, signature }: { role: string; name?: string; date?: string; signature?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5 border-x border-b border-gray-400 px-2 py-1.5 text-[9.5px]">
      <span className="text-gray-600">Signature:</span>
      <span className="inline-block min-w-[90px] border-b border-gray-400">
        <SigMark src={signature} />
      </span>
      <span className="ml-1 text-gray-600">Date:</span>
      <span className="inline-block min-w-[70px] border-b border-gray-400">{S(date) || NBSP}</span>
      <span className="ml-1 text-gray-600">Name (IN BLOCK LETTERS):</span>
      <span className="inline-block min-w-[120px] flex-1 border-b border-gray-400 font-semibold uppercase">
        {S(name) || NBSP}
      </span>
      <span className="ml-1 font-semibold">{role}</span>
    </div>
  );
}

/** A full EICR declaration signatory column (Name (Capitals) · Signature · For/on
 *  behalf of · Position · Address · Date) — matches Section G of the Condition Report. */
export function SignatoryColumn({
  role,
  name,
  position,
  company,
  address,
  date,
  signature,
}: {
  role: string;
  name?: string;
  position?: string;
  company?: string;
  address?: string;
  date?: string;
  signature?: string;
}) {
  const line = (label: string, value?: ReactNode) => (
    <div className="flex items-baseline gap-1.5">
      <span className="w-[86px] shrink-0 text-[8px] text-gray-500">{label}</span>
      <span className="min-h-[13px] flex-1 border-b border-gray-400 text-[10px]">{value || NBSP}</span>
    </div>
  );
  return (
    <div className="min-w-0 flex-1 px-1.5 py-1">
      <div className="text-[9px] font-bold text-gray-800">{role}</div>
      <div className="mt-1 space-y-1">
        {line("Name (Capitals)", S(name))}
        {line("Signature", signature ? <SigMark src={signature} /> : "")}
        {line("For/on behalf of", S(company))}
        {line("Position", S(position))}
        {line("Address", S(address))}
        {line("Date", S(date))}
      </div>
    </div>
  );
}

/** Signature / declaration cell (Name · Signature · Date · For/Position). */
export function SignatureBlock({
  role,
  name,
  position,
  date,
  company,
  signature,
}: {
  role: string;
  name?: string;
  position?: string;
  date?: string;
  company?: string;
  signature?: string;
}) {
  return (
    <div className="min-w-0 flex-1 px-1.5 py-1">
      <div className="text-[8px] font-bold uppercase tracking-wide text-gray-700">{role}</div>
      <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1.5">
        <div>
          <div className="text-[7.5px] uppercase text-gray-500">Name</div>
          <div className="min-h-[13px] border-b border-gray-400 text-[10px]">{S(name) || NBSP}</div>
        </div>
        <div>
          <div className="text-[7.5px] uppercase text-gray-500">Signature</div>
          <div className="min-h-[13px] border-b border-gray-400 text-[10px]">
            <SigMark src={signature} />
          </div>
        </div>
        <div>
          <div className="text-[7.5px] uppercase text-gray-500">{company ? "For / on behalf of" : "Position"}</div>
          <div className="min-h-[13px] border-b border-gray-400 text-[10px]">{S(company || position) || NBSP}</div>
        </div>
        <div>
          <div className="text-[7.5px] uppercase text-gray-500">Date</div>
          <div className="min-h-[13px] border-b border-gray-400 text-[10px]">{S(date) || NBSP}</div>
        </div>
      </div>
    </div>
  );
}

/** A schedule's sign-off line ("Inspected by:" / "Tested by:"): name, signature and
 *  date where the certificate has them, the blank rules where it doesn't. */
export function ScheduleSignOff({
  label,
  name,
  signature,
  date,
  className = "mt-1.5",
}: {
  label: string;
  name?: string;
  signature?: string;
  date?: string;
  className?: string;
}) {
  const LINE = "_________________________";
  return (
    <div className={`${className} flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[9px]`}>
      <span className="font-bold uppercase">{label}</span>
      <span>
        Name (Capitals) {S(name).trim() ? <span className="font-semibold uppercase">{S(name)}</span> : LINE}
      </span>
      <span>Signature {signature ? <SigMark src={signature} /> : LINE}</span>
      <span>Date {S(date).trim() || "__________"}</span>
    </div>
  );
}

/** A small print note / declaration paragraph. */
export function Declaration({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[8.5px] leading-snug text-gray-700">{children}</p>;
}
