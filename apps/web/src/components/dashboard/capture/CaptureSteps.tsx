"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle, Checks, Pencil, Plus, Trash2, Warning } from "@/lib/icons";
import Button from "../Button";
import AmountInput from "../AmountInput";
import { ChoiceField, FlagNote, Observations, ReviewField, QUIET, CALM, FLAGGED, type ReviewHandlers } from "./CaptureReview";
import {
  CIRCUIT_COLUMNS,
  OBSERVATION_CODE_META,
  type CertCircuitInput,
  type CertEditFields,
} from "@/lib/certificates-types";
import {
  CAPTURE_SECTIONS,
  REVIEW_CIRCUIT_COLUMNS,
  buildCards,
  cardOfFlag,
  cellKey,
  fieldKey,
  irStatus,
  partFields,
  rcdStatus,
  zsStatus,
  type CaptureCard,
  type CaptureCertType,
  type ReadingStatus,
} from "@/lib/capture";

/**
 * Capture's step-through checker — the certificate fills in one part at a time.
 *
 * The parts are the installation, supply and earthing, each circuit, and the
 * observations, in the order they sit on the certificate. Only the parts checked so
 * far and the one being checked are shown, so the certificate builds up as you go:
 *
 *   green tick  the part is right: it folds to one line with a tick, the next appears
 *   pen         the part opens as its fields; the tick then confirms the fix
 *
 * A checked part can be reopened with its pen. Readings are big, with a mark beside
 * the ones that can be judged at a glance (Zs against its max, insulation
 * resistance, RCD time) and an amber outline on anything the AI flagged. Once the
 * check reaches the circuits they're all listed, and the ones the AI didn't flag can
 * be ticked in one go (AllCircuitsButton). Nothing here saves: checking every part
 * shows the finish button (Sign and finish) at the foot of the certificate.
 */

type Props = Omit<ReviewHandlers, "onCheck"> & {
  /** The certificate's name, for the head of the sheet. */
  title: string;
  fields: CertEditFields;
  flags: Record<string, string>;
  checked: string[];
  onCheckCard: (id: string, value: boolean) => void;
  /** Tick several parts at once (the circuits). */
  onCheckAll: (ids: string[]) => void;
  onComplete: () => void;
  completeLabel: string;
  saving: boolean;
};

const TONE: Record<ReadingStatus, string> = {
  pass: "text-green-600",
  close: "text-amber-600",
  fail: "text-red-600",
  none: "text-faint",
};

function fmt(v: number | undefined, unit = ""): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return unit ? `${v} ${unit}` : String(v);
}

function fmtIr(v: number | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v >= 999 ? ">999" : String(v);
}

function fmtDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "B32" the way it's written on the board; "32 A" if the type wasn't read. */
function deviceOf(c: CertCircuitInput): string {
  if (c.ocpdType) return `${c.ocpdType}${c.overcurrentRating ?? ""}`;
  return c.overcurrentRating != null ? `${c.overcurrentRating} A` : "Device —";
}

/** A checked part, folded to one line: what it is and what it says. */
export function summaryOf(part: CaptureCard, f: CertEditFields): { eyebrow: string; line: string } {
  const join = (xs: (string | false | undefined | null)[]) => xs.filter(Boolean).join(" · ");
  switch (part.kind) {
    case "installation":
      return {
        eyebrow: "Installation",
        line: join([f.installation_address || "No address", f.client_name, f.date_of_inspection && fmtDate(f.date_of_inspection)]),
      };
    case "supply":
      return {
        eyebrow: "Supply and earthing",
        line:
          join([
            f.earthing_type,
            f.external_loop_impedance && `Ze ${f.external_loop_impedance} Ω`,
            f.prospective_fault_current && `Ipf ${f.prospective_fault_current} kA`,
          ]) || "Nothing read",
      };
    case "circuit": {
      const c = f.circuits[part.row];
      if (!c) return { eyebrow: "Circuit", line: "" };
      return {
        eyebrow: `Circuit ${c.circuitNumber ?? part.row + 1}`,
        line: join([c.circuitDesignation || "Unnamed circuit", deviceOf(c), c.zs != null && `Zs ${c.zs} Ω`]),
      };
    }
    case "circuits-empty":
      return { eyebrow: "Board and circuits", line: "No circuits" };
    default: {
      const n = f.observations.length;
      const cond =
        f.overall_condition === "satisfactory" ? "Satisfactory" : f.overall_condition === "unsatisfactory" ? "Unsatisfactory" : "";
      return { eyebrow: "Observations", line: join([n ? `${n} observation${n === 1 ? "" : "s"}` : "No observations", cond]) };
    }
  }
}

/**
 * The circuits' one tick (founder, 10 Oct 2026: no tick per circuit once they've been
 * looked through): every circuit not ticked yet that the AI didn't flag. Flagged ones
 * keep their own tick, so they're still looked at one by one.
 */
export function AllCircuitsButton({
  count,
  flagged,
  onClick,
  className = "",
}: {
  count: number;
  flagged: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 text-[14px] font-semibold text-white transition-colors hover:bg-green-700"
      >
        <Checks className="h-4 w-4 shrink-0" />
        {flagged ? `${count} circuits look right` : `All ${count} circuits look right`}
      </button>
      {flagged ? (
        <p className="mt-1.5 text-[12px] text-faint">
          {flagged} flagged: check {flagged === 1 ? "it" : "them"} one by one.
        </p>
      ) : null}
    </div>
  );
}

/** The circuits to tick in one go, once the check has reached them (see AllCircuitsButton). */
export function circuitsToTick(
  parts: CaptureCard[],
  firstOpen: number,
  checked: Set<string>,
  flagsByPart: Record<string, unknown[]>,
): { onCircuits: boolean; ids: string[]; flagged: number } {
  const onCircuits = firstOpen !== -1 && parts[firstOpen]?.kind === "circuit";
  if (!onCircuits) return { onCircuits, ids: [], flagged: 0 };
  const open = parts.filter((p) => p.kind === "circuit" && !checked.has(p.id));
  const ids = open.filter((p) => !flagsByPart[p.id]?.length).map((p) => p.id);
  return { onCircuits, ids, flagged: open.length - ids.length };
}

export default function CaptureSteps({
  title,
  fields,
  flags,
  checked,
  onCheckCard,
  onCheckAll,
  onComplete,
  completeLabel,
  saving,
  ...h
}: Props) {
  const parts = useMemo(() => buildCards(fields), [fields]);
  const checkedSet = useMemo(() => new Set(checked), [checked]);
  // The part whose pen is open. A removed circuit can't stay open.
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId && parts.some((p) => p.id === editingId) ? editingId : null;

  const firstOpen = parts.findIndex((p) => !checkedSet.has(p.id));
  const allDone = firstOpen === -1;
  const current = editing ?? (allDone ? null : parts[firstOpen].id);
  const done = parts.filter((p) => checkedSet.has(p.id)).length;

  const flagsByPart = useMemo(() => {
    const out: Record<string, { key: string; reason: string }[]> = {};
    for (const [key, reason] of Object.entries(flags)) (out[cardOfFlag(key)] ??= []).push({ key, reason });
    return out;
  }, [flags]);

  // Everything up to the first unchecked part is on the sheet; the rest hasn't appeared
  // yet — except, once the check reaches them, all the circuits, to look through.
  const bulk = circuitsToTick(parts, firstOpen, checkedSet, flagsByPart);
  const shown = allDone ? parts : parts.filter((p, i) => i <= firstOpen || (bulk.onCircuits && p.kind === "circuit"));
  const waiting = parts.length - shown.length;

  // Bring the part being checked into view as the sheet grows.
  const currentRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    currentRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [current, allDone]);

  function tick(id: string) {
    onCheckCard(id, true);
    setEditingId(null);
  }

  // Keyboard: → ticks the part being checked. Never while typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight" && current) {
        e.preventDefault();
        tick(current);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="min-w-0 max-w-[680px]">
      <div className="rounded-xl border border-line bg-paper shadow-soft">
        {/* Head of the sheet: which certificate, and how far through it you are. */}
        <div className="px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-[15px] font-semibold text-ink">{title}</p>
            <span className="shrink-0 text-[12px] font-medium tabular-nums text-muted">
              {done}/{parts.length}
            </span>
          </div>
          <div className="mt-2.5 h-1 rounded-sm bg-line">
            <div
              className="h-full rounded-sm bg-green-600 transition-[width] duration-300"
              style={{ width: `${(done / Math.max(1, parts.length)) * 100}%` }}
            />
          </div>
        </div>

        <ol>
          {shown.map((p) => {
            const isCurrent = p.id === current;
            const isChecked = checkedSet.has(p.id);
            const isEditing = p.id === editing;
            const partFlags = flagsByPart[p.id] ?? [];
            return (
              <li
                key={p.id}
                ref={isCurrent ? (currentRef as React.RefObject<HTMLLIElement>) : undefined}
                className={`scroll-mt-4 border-t border-line px-5 sm:px-6 ${
                  isCurrent
                    ? "bg-paper py-5 motion-safe:animate-[capture-card-in_240ms_ease-out]"
                    : "py-3"
                }`}
              >
                {isCurrent ? (
                  <div className="flex items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <CardBody card={p} fields={fields} flags={flags} editing={isEditing} checked={isChecked} {...h} />
                      {partFlags.length > 0 && !isEditing ? (
                        <ul className="mt-4 space-y-1.5">
                          {partFlags.map((f) => (
                            <li key={f.key}>
                              <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {p.kind === "circuit" && bulk.ids.length > 1 && !isEditing ? (
                        <AllCircuitsButton
                          count={bulk.ids.length}
                          flagged={bulk.flagged}
                          onClick={() => {
                            onCheckAll(bulk.ids);
                            setEditingId(null);
                          }}
                          className="mt-5 max-w-xs"
                        />
                      ) : null}
                    </div>
                    {/* The two choices, next to the part — big enough for a thumb on site. */}
                    <div className="flex shrink-0 flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => tick(p.id)}
                        aria-label={isEditing ? "Done, this part is right" : "This part is right"}
                        title={isEditing ? "Done" : "It's right"}
                        className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700"
                      >
                        <Check className="h-6 w-6" weight="bold" />
                      </button>
                      {isEditing ? null : (
                        <button
                          type="button"
                          onClick={() => setEditingId(p.id)}
                          aria-label="Edit this part"
                          title="Edit"
                          className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10"
                        >
                          <Pencil className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <CheckedLine
                    {...summaryOf(p, fields)}
                    checked={isChecked}
                    onEdit={() => setEditingId(p.id)}
                  />
                )}
              </li>
            );
          })}
        </ol>

        {/* Foot of the sheet: what's still to come, or Complete. */}
        {allDone && !editing ? (
          <div ref={current ? undefined : (currentRef as React.RefObject<HTMLDivElement>)} className="border-t border-line px-5 py-6 text-center sm:px-6 motion-safe:animate-[capture-card-in_240ms_ease-out]">
            <CheckCircle className="mx-auto h-9 w-9 text-green-600" weight="fill" />
            <p className="mt-2 text-[17px] font-semibold text-ink">All checked</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {fields.circuits.length} circuit{fields.circuits.length === 1 ? "" : "s"} · {fields.observations.length} observation
              {fields.observations.length === 1 ? "" : "s"}
            </p>
            <button
              type="button"
              onClick={onComplete}
              disabled={saving}
              className="mt-5 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-primary text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              <CheckCircle className="h-4 w-4" /> {saving ? "Saving…" : completeLabel}
            </button>
          </div>
        ) : waiting > 0 ? (
          <p className="border-t border-line px-5 py-3 text-[12.5px] text-faint sm:px-6">
            {waiting} more
          </p>
        ) : null}
      </div>
      <p className="mt-3 text-[11.5px] text-faint">
        Tick if right. Pen to change.
      </p>
    </div>
  );
}

/** A part that's been ticked: one line, a green tick, and its pen to reopen it. */
function CheckedLine({
  eyebrow,
  line,
  checked,
  onEdit,
}: {
  eyebrow: string;
  line: string;
  checked: boolean;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      {checked ? (
        <CheckCircle className="h-5 w-5 shrink-0 text-green-600" weight="fill" aria-label="Checked" />
      ) : (
        <span className="h-5 w-5 shrink-0 rounded-full border-2 border-line" aria-label="Not checked" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-medium text-faint">{eyebrow}</p>
        <p className="truncate text-[13.5px] font-medium text-ink">{line}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${eyebrow}`}
        title="Edit"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10"
      >
        <Pencil className="h-4 w-4" />
      </button>
    </div>
  );
}

/* ── Pieces ─────────────────────────────────────────────────────────────────── */

/** "Zs", "Main bonding"… — the reading a flag is about, for the note on the card. */
export function flagLabel(key: string): string {
  if (key.startsWith("c:")) {
    const column = key.split(":")[2];
    return (
      REVIEW_CIRCUIT_COLUMNS.find((c) => c.key === column)?.label ??
      CIRCUIT_COLUMNS.find((c) => c.key === column)?.label ??
      column
    );
  }
  const field = key.slice(2);
  for (const s of CAPTURE_SECTIONS) {
    const def = s.fields.find((f) => f.key === field);
    if (def) return def.label;
  }
  return field;
}

function Mark({ status }: { status: ReadingStatus }) {
  if (status === "none") return null;
  if (status === "pass") return <CheckCircle className={`h-4 w-4 ${TONE.pass}`} weight="fill" aria-label="Within limit" />;
  return <Warning className={`h-4 w-4 ${TONE[status]}`} weight="fill" aria-label={status === "fail" ? "Over the limit" : "Close to the limit"} />;
}

/** One reading: small label, big value, optional mark, amber outline if flagged. */
function Tile({
  label,
  value,
  status = "none",
  flagged,
  wide,
}: {
  label: string;
  value: string;
  status?: ReadingStatus;
  flagged?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${flagged ? FLAGGED : "border-line bg-canvas"} ${wide ? "col-span-2" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11.5px] font-medium text-faint">{label}</span>
        {flagged ? <Warning className="h-3.5 w-3.5 shrink-0 text-amber-600" weight="fill" aria-label="Flagged" /> : <Mark status={status} />}
      </div>
      <p
        className={`mt-0.5 break-words font-semibold tabular-nums text-ink ${
          value.length > 10 ? "text-[15px] leading-snug" : "text-[19px] leading-tight"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function CardHeader({ eyebrow, title }: { eyebrow: string; title: string; checked?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-medium text-faint">{eyebrow}</p>
      <h3 className="mt-0.5 text-[18px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h3>
    </div>
  );
}

export function CardBody({
  card,
  fields,
  flags,
  editing,
  checked,
  bare,
  certType,
  ...h
}: Omit<ReviewHandlers, "onCheck"> & {
  /** Fields only — the sheet that holds them already names the part. */
  bare?: boolean;
  /** Which form: the edit boxes are the ones this type's form has in the part. */
  certType?: CaptureCertType;
  card: CaptureCard;
  fields: CertEditFields;
  flags: Record<string, string>;
  editing: boolean;
  checked: boolean;
}) {
  if (card.kind === "installation" || card.kind === "supply") {
    const section = CAPTURE_SECTIONS.find((s) => s.id === card.kind)!;
    if (editing) {
      return (
        <div>
          {bare ? null : <CardHeader eyebrow="Fix" title={section.title} checked={checked} />}
          <div className="mt-4 grid gap-x-4 gap-y-4 sm:grid-cols-2">
            {partFields(card.kind, certType).map((fd) => (
              <ReviewField
                key={fd.key}
                def={fd}
                value={fields[fd.key] as string}
                flag={flags[fieldKey(fd.key)]}
                onChange={(v) => h.onField(fd.key, v as CertEditFields[typeof fd.key])}
                onResolve={() => h.onResolve(fieldKey(fd.key))}
              />
            ))}
          </div>
        </div>
      );
    }
    if (card.kind === "installation") {
      return (
        <div>
          <CardHeader eyebrow="Installation" title={fields.installation_address || "No address"} checked={checked} />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Tile label="Client" value={fields.client_name || "—"} flagged={Boolean(flags[fieldKey("client_name")])} />
            <Tile label="Inspected" value={fmtDate(fields.date_of_inspection)} flagged={Boolean(flags[fieldKey("date_of_inspection")])} />
          </div>
          {fields.installation_description ? (
            <p className="mt-3 text-[14px] leading-relaxed text-muted">{fields.installation_description}</p>
          ) : null}
        </div>
      );
    }
    const f = (k: keyof CertEditFields) => Boolean(flags[fieldKey(k)]);
    return (
      <div>
        <CardHeader eyebrow="Supply and earthing" title={fields.earthing_type || "No earthing"} checked={checked} />
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Tile label="Ze" value={fields.external_loop_impedance ? `${fields.external_loop_impedance} Ω` : "—"} flagged={f("external_loop_impedance")} />
          <Tile label="Ipf" value={fields.prospective_fault_current ? `${fields.prospective_fault_current} kA` : "—"} flagged={f("prospective_fault_current")} />
          <Tile
            label="Supply"
            value={[fields.nominal_voltage && `${fields.nominal_voltage} V`, fields.nominal_frequency && `${fields.nominal_frequency} Hz`].filter(Boolean).join(" · ") || "—"}
            flagged={f("nominal_voltage") || f("nominal_frequency")}
          />
          <Tile label="Earthing conductor" value={fields.earthing_conductor_csa || "—"} flagged={f("earthing_conductor_csa")} />
          <Tile label="Main bonding" value={fields.main_bonding_csa || "—"} flagged={f("main_bonding_csa")} />
          <Tile label="Live conductors" value={fields.supply_type || "—"} flagged={f("supply_type")} />
        </div>
      </div>
    );
  }

  if (card.kind === "circuit") {
    const c = fields.circuits[card.row];
    if (!c) return null;
    const flagged = (k: keyof CertCircuitInput) => Boolean(flags[cellKey(card.row, k)]);
    const no = c.circuitNumber ?? card.row + 1;
    if (editing) {
      return (
        <div>
          {bare ? null : <CardHeader eyebrow={`Fix circuit ${no}`} title={c.circuitDesignation || "Circuit"} checked={checked} />}
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
            {CIRCUIT_COLUMNS.map((col) => (
              <CellField key={col.key} row={card.row} col={col} circuit={c} flag={flags[cellKey(card.row, col.key)]} onCell={h.onCell} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => h.onRemoveCircuit(card.row)}
            className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove circuit
          </button>
        </div>
      );
    }
    const zs = zsStatus(c.zs, c.maxZsPermitted);
    const ratio = c.zs != null && c.maxZsPermitted ? Math.min(1, c.zs / c.maxZsPermitted) : 0;
    const device = deviceOf(c);
    const ring = c.ringLine != null || c.ringNeutral != null || c.ringCpc != null;
    return (
      <div>
        <CardHeader eyebrow={`Circuit ${no}`} title={c.circuitDesignation || "Unnamed circuit"} checked={checked} />

        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip flagged={flagged("ocpdType") || flagged("overcurrentRating")}>{device}</Chip>
          {c.rcdPresent || c.rcdRating != null ? <Chip flagged={flagged("rcdRating")}>RCD {fmt(c.rcdRating, "mA")}</Chip> : null}
          <Chip flagged={flagged("conductorSizeLive") || flagged("conductorSizeCpc")}>
            {c.conductorSizeLive || "—"} / {c.conductorSizeCpc || "—"} mm²
          </Chip>
        </div>

        {/* Zs against its max — the one reading most worth a glance. */}
        <div className={`mt-4 rounded-lg border px-3.5 py-3 ${flagged("zs") ? FLAGGED : "border-line bg-canvas"}`}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] font-medium text-faint">Zs measured</span>
            <span className="flex items-center gap-1.5 text-[11.5px] text-faint">
              {c.maxZsPermitted != null ? `max ${c.maxZsPermitted} Ω` : "no max"}
              {flagged("zs") ? <Warning className="h-3.5 w-3.5 text-amber-600" weight="fill" /> : <Mark status={zs} />}
            </span>
          </div>
          <p className="mt-0.5 text-[26px] font-semibold leading-tight tabular-nums text-ink">{fmt(c.zs, "Ω")}</p>
          {c.maxZsPermitted != null && c.zs != null ? (
            <div className="relative mt-2 h-1.5 rounded-sm bg-line">
              <div
                className={`absolute inset-y-0 left-0 rounded-sm ${zs === "fail" ? "bg-red-600" : zs === "close" ? "bg-amber-500" : "bg-green-600"}`}
                style={{ width: `${Math.max(4, ratio * 100)}%` }}
              />
              <div aria-hidden className="absolute -top-0.5 h-2.5 w-px bg-muted" style={{ left: "80%" }} />
            </div>
          ) : null}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Tile label="R1+R2" value={fmt(c.continuityR1R2, "Ω")} flagged={flagged("continuityR1R2")} />
          <Tile label="IR" value={`${fmtIr(c.insulationResistanceLPE)}${c.insulationResistanceLPE != null ? " MΩ" : ""}`} status={irStatus(c.insulationResistanceLPE)} flagged={flagged("insulationResistanceLPE")} />
          <Tile label="RCD" value={fmt(c.rcdTripTime, "ms")} status={rcdStatus(c.rcdTripTime)} flagged={flagged("rcdTripTime")} />
          <Tile label="Polarity" value={c.polarity ? "✓" : "—"} status={c.polarity ? "pass" : "none"} flagged={flagged("polarity")} />
        </div>

        {ring ? (
          <p className="mt-3 text-[12.5px] tabular-nums text-muted">
            Ring r1 {fmt(c.ringLine)} · rn {fmt(c.ringNeutral)} · r2 {fmt(c.ringCpc)}
          </p>
        ) : null}
      </div>
    );
  }

  if (card.kind === "circuits-empty") {
    return (
      <div>
        <CardHeader eyebrow="Board and circuits" title="No circuits found" checked={checked} />
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          Add them, or retake the board photo.
        </p>
        <Button className="mt-4" onClick={h.onAddCircuit}>
          <Plus className="h-3.5 w-3.5" /> Add circuit
        </Button>
      </div>
    );
  }

  // Observations
  if (editing) {
    const defs = partFields("observations", certType);
    return (
      <div>
        {bare ? null : <CardHeader eyebrow="Fix" title="Observations" checked={checked} />}
        {defs.length ? (
          <div className="mt-4 grid gap-y-4">
            {defs.map((fd) => (
              <ReviewField
                key={fd.key}
                def={fd}
                value={fields[fd.key] as string}
                flag={flags[fieldKey(fd.key)]}
                onChange={(v) => h.onField(fd.key, v as CertEditFields[typeof fd.key])}
                onResolve={() => h.onResolve(fieldKey(fd.key))}
              />
            ))}
          </div>
        ) : null}
        <div className="mt-5">
          <Observations items={fields.observations} {...h} />
        </div>
      </div>
    );
  }
  const cond = fields.overall_condition;
  return (
    <div>
      <CardHeader
        eyebrow="Observations"
        title={fields.observations.length ? `${fields.observations.length} observation${fields.observations.length === 1 ? "" : "s"}` : "No observations"}
        checked={checked}
      />
      <p className={`mt-2 flex items-center gap-1.5 text-[14px] font-semibold ${cond === "unsatisfactory" ? "text-red-600" : cond === "satisfactory" ? "text-green-600" : "text-faint"}`}>
        {cond === "satisfactory" ? <CheckCircle className="h-4 w-4" weight="fill" /> : cond === "unsatisfactory" ? <Warning className="h-4 w-4" weight="fill" /> : null}
        {cond === "satisfactory" ? "Satisfactory" : cond === "unsatisfactory" ? "Unsatisfactory" : "Condition not set"}
      </p>
      {fields.observations.length ? (
        <ul className="mt-4 space-y-2.5">
          {fields.observations.map((o, i) => (
            <li key={i} className="flex items-start gap-3">
              <span
                className={`mt-0.5 w-10 shrink-0 rounded-md py-1 text-center text-[12px] font-bold ${
                  OBSERVATION_CODE_META[o.code]?.tone ?? "bg-canvas text-muted"
                }`}
              >
                {o.code || "—"}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium text-ink">{o.description || "No description"}</span>
                {o.location ? <span className="block text-[12.5px] text-muted">{o.location}</span> : null}
                {o.rectified || (o.suggested && o.code) ? (
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {o.rectified ? (
                      <span className="rounded-md bg-green-50 px-1.5 py-0.5 text-[11.5px] font-medium text-green-700">Fixed on site</span>
                    ) : null}
                    {o.suggested && o.code ? (
                      <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11.5px] font-medium text-amber-700">Suggested code</span>
                    ) : null}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Chip({ children, flagged }: { children: React.ReactNode; flagged?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[13px] font-semibold tabular-nums text-ink ${
        flagged ? FLAGGED : "border-line bg-canvas"
      }`}
    >
      {children}
      {flagged ? <Warning className="h-3 w-3 text-amber-600" weight="fill" /> : null}
    </span>
  );
}

/** One circuit field in the card's Fix mode. */
function CellField({
  row,
  col,
  circuit,
  flag,
  onCell,
}: {
  row: number;
  col: { key: keyof CertCircuitInput; label: string };
  circuit: CertCircuitInput;
  flag: string | undefined;
  onCell: ReviewHandlers["onCell"];
}) {
  const def = CIRCUIT_COLUMNS.find((c) => c.key === col.key);
  const kind = def?.kind ?? "text";
  const cls = `${QUIET} h-10 ${flag ? FLAGGED : CALM}`;
  const wideCol = col.key === "circuitDesignation" || col.key === "observations";
  const button = col.key === "rcdButton" || col.key === "afddButton";
  return (
    <div className={`flex flex-col gap-1 ${wideCol ? "col-span-2 sm:col-span-3" : button || kind === "bool" ? "col-span-2 sm:col-span-1" : ""}`}>
      <span className="text-[11.5px] text-faint">{def?.label ?? col.label}</span>
      {kind === "bool" ? (
        <ChoiceField
          choice={YES_NO}
          value={circuit[col.key] === true ? "yes" : circuit[col.key] === false ? "no" : ""}
          flagged={Boolean(flag)}
          onChange={(v) => onCell(row, col.key, v === "yes")}
        />
      ) : button ? (
        <ChoiceField
          choice={TEST_BUTTON}
          value={String(circuit[col.key] ?? "")}
          flagged={Boolean(flag)}
          onChange={(v) => onCell(row, col.key, v)}
        />
      ) : kind === "num" ? (
        <AmountInput
          className={cls}
          keepEmpty
          value={circuit[col.key] == null ? undefined : Number(circuit[col.key])}
          onChange={(n) => onCell(row, col.key, Number.isNaN(n) ? undefined : n)}
        />
      ) : (
        <input
          aria-label={def?.label ?? col.label}
          className={cls}
          value={(circuit[col.key] as string) ?? ""}
          onChange={(e) => onCell(row, col.key, e.target.value)}
        />
      )}
      {flag ? <span className="text-[11px] text-amber-600">{flag}</span> : null}
    </div>
  );
}

const YES_NO = {
  options: [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
};
/** The schedule's test-button columns take a tick, a cross or N/A. */
const TEST_BUTTON = {
  options: [
    { value: "✓", label: "✓" },
    { value: "✗", label: "✗" },
    { value: "N/A", label: "N/A" },
  ],
};
