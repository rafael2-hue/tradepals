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
import type { ReactNode } from "react";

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

/** The A4 sheet. Multiple stack; each `<FormSheet>` starts on a fresh printed page. */
export function FormSheet({ children, first }: { children: ReactNode; first?: boolean }) {
  return (
    <section
      className="mx-auto w-full max-w-[840px] bg-white px-8 py-7 text-[#111] shadow-sm print:max-w-none print:px-6 print:py-5 print:shadow-none"
      style={first ? undefined : { breakBefore: "page" }}
    >
      {children}
    </section>
  );
}

/** Title block: contractor identity (+ optional logo) left, form title + serial right. */
export function TitleBlock({
  title,
  standard,
  formRef,
  business,
  logoUrl,
  contact,
  serial,
  brand,
}: {
  title: string;
  standard: string;
  formRef: string;
  business: string;
  logoUrl?: string | null;
  contact?: string;
  serial?: string;
  brand: string;
}) {
  return (
    <div className="border-2 border-gray-800">
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 border-r border-gray-800 px-3 py-2.5">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 rounded object-contain" />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold leading-tight">{business || "Contractor"}</p>
            {contact ? <p className="truncate text-[9px] text-gray-600">{contact}</p> : null}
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
    <div className="mt-3 flex items-center gap-2 bg-gray-800 px-2 py-[3px] text-white">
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
        Overall assessment of the installation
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

export type Col = { key: string; label: string; w?: string; center?: boolean };

/** A ruled schedule table (schedule of inspections / circuit details & test results /
 *  appliance register). `minRows` pads with blank ruled rows so short schedules still
 *  read as a form. Cells render blank (never "—") where a value is absent. */
export function ScheduleTable({
  columns,
  rows,
  minRows = 0,
  cellRender,
}: {
  columns: Col[];
  rows: Row[];
  minRows?: number;
  cellRender?: (row: Row, col: Col) => ReactNode;
}) {
  const pad = Math.max(0, minRows - rows.length);
  const body = [...rows, ...Array.from({ length: pad }, () => ({}) as Row)];
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-[8px]">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className="border border-gray-500 bg-gray-100 px-1 py-[3px] text-center align-middle font-semibold uppercase leading-tight tracking-tight"
                style={c.w ? { width: c.w } : undefined}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => {
                const rendered = cellRender ? cellRender(row, c) : S(row[c.key]);
                const empty = rendered === "" || rendered == null;
                return (
                  <td
                    key={c.key}
                    className={`border border-gray-400 px-1 py-[3px] align-middle leading-snug ${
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

/** Signature / declaration cell (Name · Signature · Date · For/Position). */
export function SignatureBlock({
  role,
  name,
  position,
  date,
  company,
}: {
  role: string;
  name?: string;
  position?: string;
  date?: string;
  company?: string;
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
          <div className="min-h-[13px] border-b border-gray-400 text-[10px]">{NBSP}</div>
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

/** A small print note / declaration paragraph. */
export function Declaration({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[8.5px] leading-snug text-gray-700">{children}</p>;
}
