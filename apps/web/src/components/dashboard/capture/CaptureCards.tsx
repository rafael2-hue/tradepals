"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Warning } from "@/lib/icons";
import Button from "../Button";
import AmountInput from "../AmountInput";
import { FlagNote, Observations, ReviewField, QUIET, CALM, FLAGGED, type ReviewHandlers } from "./CaptureReview";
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
  rcdStatus,
  zsStatus,
  type CaptureCard,
  type ReadingStatus,
} from "@/lib/capture";

/**
 * Capture's card checker — the review as a deck you swipe through.
 *
 * One card per thing an electrician signs off: the installation, supply and
 * earthing, each circuit, the observations. Each card leads with the numbers, big,
 * with a mark beside the ones that can be judged at a glance (Zs against its max,
 * insulation resistance, RCD time) and an amber outline on anything the AI flagged.
 *
 *   swipe right · tap "Looks right" · →   sign the card off, next card rises
 *   swipe left  · tap "Fix"         · ←   the card turns into its fields
 *
 * Drags only claim horizontal movement (touch-action: pan-y), so the page still
 * scrolls on a phone. Nothing here saves: signing off every card unlocks Complete.
 */

type Props = Omit<ReviewHandlers, "onCheck"> & {
  fields: CertEditFields;
  flags: Record<string, string>;
  checked: string[];
  onCheckCard: (id: string, value: boolean) => void;
  onComplete: () => void;
  completeLabel: string;
  saving: boolean;
};

const SWIPE = 110; // px past which a release counts as a swipe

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

export default function CaptureCards({
  fields,
  flags,
  checked,
  onCheckCard,
  onComplete,
  completeLabel,
  saving,
  ...h
}: Props) {
  const cards = useMemo(() => buildCards(fields), [fields]);
  const checkedSet = useMemo(() => new Set(checked), [checked]);
  const firstOpen = cards.findIndex((c) => !checkedSet.has(c.id));
  const [index, setIndex] = useState(firstOpen === -1 ? cards.length : firstOpen);
  const [editing, setEditing] = useState(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<0 | 1>(0);
  const drag = useRef<{ x: number; y: number; id: number; locked: boolean | null } | null>(null);

  // Cards can disappear (a circuit removed) or be unchecked from the list view —
  // past the end only means "done" when every card really is checked.
  const allDone = cards.every((c) => checkedSet.has(c.id));
  const firstOpenNow = cards.findIndex((c) => !checkedSet.has(c.id));
  const at = index >= cards.length ? (allDone ? cards.length : firstOpenNow) : index;
  const card: CaptureCard | undefined = cards[at];
  const showDone = !card;

  const flagsByCard = useMemo(() => {
    const out: Record<string, { key: string; reason: string }[]> = {};
    for (const [key, reason] of Object.entries(flags)) (out[cardOfFlag(key)] ??= []).push({ key, reason });
    return out;
  }, [flags]);

  function nextOpen(from: number, done: Set<string>): number {
    for (let i = from + 1; i < cards.length; i++) if (!done.has(cards[i].id)) return i;
    for (let i = 0; i <= from && i < cards.length; i++) if (!done.has(cards[i].id)) return i;
    return cards.length;
  }

  function lookRight() {
    if (!card || leaving) return;
    const done = new Set(checkedSet);
    done.add(card.id);
    onCheckCard(card.id, true);
    setEditing(false);
    setLeaving(1);
    window.setTimeout(() => {
      setLeaving(0);
      setDx(0);
      setIndex(nextOpen(at, done));
    }, 210);
  }

  function goTo(i: number) {
    setEditing(false);
    setDx(0);
    setIndex(Math.max(0, Math.min(i, cards.length)));
  }

  // Keyboard: → signs off, ← opens the fields. Never while typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (editing || showDone) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        lookRight();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setEditing(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (editing || leaving) return;
    if ((e.target as HTMLElement).closest("button, input, select, textarea, a, label")) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, locked: null };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (d.locked === null) {
      if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) {
        d.locked = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      } else if (Math.abs(my) > 8) {
        drag.current = null; // a vertical scroll, not a swipe
        return;
      }
    }
    if (d.locked) setDx(mx);
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d?.locked) return;
    setDragging(false);
    if (dx > SWIPE) lookRight();
    else if (dx < -SWIPE) {
      setDx(0);
      setEditing(true);
    } else setDx(0);
  }

  const remaining = cards.filter((c) => !checkedSet.has(c.id)).length;
  const cardFlags = card ? flagsByCard[card.id] ?? [] : [];

  return (
    <div className="min-w-0 max-w-[620px]">
      {/* Progress — one segment per card; tap one to jump to it. */}
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 gap-1" role="list" aria-label="Cards">
          {cards.map((c, i) => {
            const done = checkedSet.has(c.id);
            const flagged = !done && (flagsByCard[c.id]?.length ?? 0) > 0;
            return (
              <button
                key={c.id}
                type="button"
                role="listitem"
                onClick={() => goTo(i)}
                aria-label={`Card ${i + 1}${done ? ", checked" : flagged ? ", to check" : ""}`}
                className={`h-1.5 min-w-0 flex-1 rounded-sm transition-colors ${
                  i === at && !showDone ? "bg-ink" : done ? "bg-green-600" : flagged ? "bg-amber-500" : "bg-line"
                }`}
              />
            );
          })}
        </div>
        <span className="shrink-0 text-[12px] font-medium tabular-nums text-muted">
          {cards.length - remaining} / {cards.length}
        </span>
      </div>

      {showDone ? (
        <DoneCard
          cards={cards.length}
          circuits={fields.circuits.length}
          observations={fields.observations.length}
          onComplete={onComplete}
          completeLabel={completeLabel}
          saving={saving}
          canComplete={allDone}
          onAgain={() => goTo(0)}
        />
      ) : card ? (
        <>
          <div className="relative mt-5">
            {/* The deck behind — two shells so it reads as a stack (DOM order stacks them). */}
            {remaining > 2 ? (
              <div aria-hidden className="absolute inset-x-8 -bottom-6 top-6 rounded-xl border border-line bg-paper" />
            ) : null}
            {remaining > 1 ? (
              <div aria-hidden className="absolute inset-x-4 -bottom-3 top-3 rounded-xl border border-line bg-paper" />
            ) : null}

            <div key={`${card.id}-${at}`} className="relative motion-safe:animate-[capture-card-in_220ms_ease-out]">
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={
                  leaving
                    ? {
                        transform: "translateX(130%) rotate(14deg)",
                        opacity: 0,
                        transition: "transform 210ms ease-in, opacity 210ms ease-in",
                      }
                    : {
                        transform: `translateX(${dx}px) rotate(${dx / 24}deg)`,
                        transition: dragging ? "none" : "transform 200ms ease-out",
                      }
                }
                className={`relative touch-pan-y rounded-xl border bg-paper p-5 shadow-soft sm:p-6 ${
                  checkedSet.has(card.id) ? "border-green-600/40" : "border-line"
                } ${editing ? "" : "cursor-grab select-none active:cursor-grabbing"}`}
              >
                {/* Swipe stamps — fade in with the drag. */}
                <Stamp side="right" amount={Math.max(0, Math.min(1, dx / SWIPE))} />
                <Stamp side="left" amount={Math.max(0, Math.min(1, -dx / SWIPE))} />

                <CardBody
                  card={card}
                  fields={fields}
                  flags={flags}
                  editing={editing}
                  checked={checkedSet.has(card.id)}
                  {...h}
                />

                {cardFlags.length > 0 && !editing ? (
                  <ul className="mt-4 space-y-1.5">
                    {cardFlags.map((f) => (
                      <li key={f.key}>
                        <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>

          {/* Actions — big enough for a thumb on site. */}
          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={() => goTo(at - 1)}
              disabled={at === 0}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-paper text-muted shadow-button transition-colors hover:text-ink disabled:opacity-40"
              aria-label="Previous card"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {editing ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-ink text-[14px] font-semibold text-paper shadow-button transition-colors hover:bg-ink-700"
              >
                <Check className="h-4 w-4" /> Done
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-paper text-[14px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
                >
                  <Pencil className="h-4 w-4" /> Fix
                </button>
                {checkedSet.has(card.id) ? (
                  <button
                    type="button"
                    onClick={() => goTo(nextOpen(at, checkedSet))}
                    className="flex h-11 flex-[1.4] items-center justify-center gap-2 rounded-lg bg-ink text-[14px] font-semibold text-paper shadow-button transition-colors hover:bg-ink-700"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={lookRight}
                    className="flex h-11 flex-[1.4] items-center justify-center gap-2 rounded-lg bg-ink text-[14px] font-semibold text-paper shadow-button transition-colors hover:bg-ink-700"
                  >
                    <Check className="h-4 w-4" /> Looks right
                  </button>
                )}
              </>
            )}
          </div>
          <p className="mt-3 text-center text-[11.5px] text-faint">
            {checkedSet.has(card.id) ? (
              <button type="button" onClick={() => onCheckCard(card.id, false)} className="underline decoration-line underline-offset-2 hover:text-ink">
                Undo this check
              </button>
            ) : (
              <>
                Swipe right if it looks right, left to fix it.
                <span className="hidden sm:inline"> Arrow keys work too.</span>
              </>
            )}
          </p>
        </>
      ) : null}
    </div>
  );
}

/* ── Pieces ─────────────────────────────────────────────────────────────────── */

/** "Zs", "Main bonding"… — the reading a flag is about, for the note on the card. */
function flagLabel(key: string): string {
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

function Stamp({ side, amount }: { side: "left" | "right"; amount: number }) {
  if (amount <= 0) return null;
  const right = side === "right";
  return (
    <span
      aria-hidden
      style={{ opacity: amount }}
      className={`pointer-events-none absolute top-5 z-10 flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-[13px] font-bold uppercase tracking-wide ${
        right ? "left-5 -rotate-6 border-green-600 text-green-600" : "right-5 rotate-6 border-amber-600 text-amber-600"
      } bg-paper`}
    >
      {right ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
      {right ? "Looks right" : "Fix"}
    </span>
  );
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

function CardHeader({ eyebrow, title, checked }: { eyebrow: string; title: string; checked: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 pr-1">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-faint">{eyebrow}</p>
        <h3 className="mt-0.5 text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h3>
      </div>
      {checked ? (
        <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-green-600">
          <CheckCircle className="h-4 w-4" weight="fill" /> Checked
        </span>
      ) : null}
    </div>
  );
}

function CardBody({
  card,
  fields,
  flags,
  editing,
  checked,
  ...h
}: Omit<ReviewHandlers, "onCheck"> & {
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
          <CardHeader eyebrow="Fix" title={section.title} checked={checked} />
          <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {section.fields.map((fd) => (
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
          <CardHeader eyebrow="Installation" title={fields.installation_address || "No address read"} checked={checked} />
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
        <CardHeader eyebrow="Supply and earthing" title={fields.earthing_type || "Earthing not read"} checked={checked} />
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
          <CardHeader eyebrow={`Fix circuit ${no}`} title={c.circuitDesignation || "Circuit"} checked={checked} />
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
            {REVIEW_CIRCUIT_COLUMNS.map((col) => (
              <CellField key={col.key} row={card.row} col={col} circuit={c} flag={flags[cellKey(card.row, col.key)]} onCell={h.onCell} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => h.onRemoveCircuit(card.row)}
            className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove this circuit
          </button>
        </div>
      );
    }
    const zs = zsStatus(c.zs, c.maxZsPermitted);
    const ratio = c.zs != null && c.maxZsPermitted ? Math.min(1, c.zs / c.maxZsPermitted) : 0;
    // "B32" the way it's written on the board; "32 A" if the type wasn't read.
    const device = c.ocpdType
      ? `${c.ocpdType}${c.overcurrentRating ?? ""}`
      : c.overcurrentRating != null
        ? `${c.overcurrentRating} A`
        : "Device —";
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
        <CardHeader eyebrow="Board and circuits" title="No circuits were read" checked={checked} />
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          Add them here, or go back to Photos and add a clearer photo of the board or the circuit chart.
        </p>
        <Button className="mt-4" onClick={h.onAddCircuit}>
          <Plus className="h-3.5 w-3.5" /> Add circuit
        </Button>
      </div>
    );
  }

  // Observations
  if (editing) {
    const cond = CAPTURE_SECTIONS.find((s) => s.id === "observations")!.fields[0];
    return (
      <div>
        <CardHeader eyebrow="Fix" title="Observations" checked={checked} />
        <div className="mt-4 max-w-xs">
          <ReviewField
            def={cond}
            value={fields.overall_condition}
            flag={flags[fieldKey("overall_condition")]}
            onChange={(v) => h.onField("overall_condition", v)}
            onResolve={() => h.onResolve(fieldKey("overall_condition"))}
          />
        </div>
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
        {cond === "satisfactory" ? "Satisfactory" : cond === "unsatisfactory" ? "Unsatisfactory" : "Overall condition not set"}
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
  return (
    <label className={`flex flex-col gap-1 ${col.key === "circuitDesignation" ? "col-span-2 sm:col-span-3" : ""}`}>
      <span className="text-[11.5px] text-faint">{def?.label ?? col.label}</span>
      {kind === "bool" ? (
        <span className="flex h-10 items-center">
          <input
            type="checkbox"
            checked={Boolean(circuit[col.key])}
            onChange={(e) => onCell(row, col.key, e.target.checked)}
            className="h-5 w-5 accent-ink"
          />
        </span>
      ) : kind === "num" ? (
        <AmountInput
          className={cls}
          keepEmpty
          value={circuit[col.key] == null ? undefined : Number(circuit[col.key])}
          onChange={(n) => onCell(row, col.key, Number.isNaN(n) ? undefined : n)}
        />
      ) : (
        <input className={cls} value={(circuit[col.key] as string) ?? ""} onChange={(e) => onCell(row, col.key, e.target.value)} />
      )}
      {flag ? <span className="text-[11px] text-amber-600">{flag}</span> : null}
    </label>
  );
}

/** Every card signed off: the one place Complete lives inside the deck. */
function DoneCard({
  cards,
  circuits,
  observations,
  onComplete,
  completeLabel,
  saving,
  canComplete,
  onAgain,
}: {
  cards: number;
  circuits: number;
  observations: number;
  onComplete: () => void;
  completeLabel: string;
  saving: boolean;
  canComplete: boolean;
  onAgain: () => void;
}) {
  return (
    <div className="mt-5 rounded-xl border border-green-600/40 bg-paper p-6 text-center shadow-soft motion-safe:animate-[capture-card-in_220ms_ease-out] sm:p-8">
      <CheckCircle className="mx-auto h-10 w-10 text-green-600" weight="fill" />
      <p className="mt-3 text-[20px] font-semibold tracking-[-0.01em] text-ink">All {cards} cards checked</p>
      <p className="mt-1 text-[14px] text-muted">
        {circuits} circuit{circuits === 1 ? "" : "s"} · {observations} observation{observations === 1 ? "" : "s"}
      </p>
      <button
        type="button"
        onClick={onComplete}
        disabled={!canComplete || saving}
        className="mt-6 inline-flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-ink text-[15px] font-semibold text-paper shadow-button transition-colors hover:bg-ink-700 disabled:opacity-60"
      >
        <CheckCircle className="h-4 w-4" /> {saving ? "Saving…" : completeLabel}
      </button>
      <div>
        <button type="button" onClick={onAgain} className="mt-3 text-[12.5px] font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink">
          Go through the cards again
        </button>
      </div>
    </div>
  );
}
