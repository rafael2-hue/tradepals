"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle, MagnifyingGlassMinus, MagnifyingGlassPlus, Pencil, Warning, X } from "@/lib/icons";
import { CertForm, type Biz } from "@/components/cert-pdf/CertForms";
import type { CertEditFields } from "@/lib/certificates-types";
import { buildCards, cardOfFlag, fieldsToCertRow, type CaptureCertType } from "@/lib/capture";
import { FlagNote, type ReviewHandlers } from "./CaptureReview";
import { AllCircuitsButton, CardBody, circuitsToTick, flagLabel, summaryOf } from "./CaptureSteps";

/**
 * Capture's check, on the certificate itself — the same form the PDF prints
 * (components/cert-pdf), filled live from what the photos said.
 *
 * The form is marked into parts (CertPart / ScheduleTable rowPart): the installation,
 * supply and earthing, each circuit's row, the observations. Parts not reached yet are
 * covered, so the certificate reveals itself one part at a time. The part being
 * checked is outlined, with a green tick and a pen beside it (in a bar at the foot of
 * the screen on a phone):
 *
 *   tick  the part is right: it gets a green tick on the page and the next one shows
 *   pen   its boxes open under it; the certificate updates as you type; tick confirms
 *
 * A ticked part's tick on the page reopens it. Once the check reaches the circuits
 * they're all uncovered, to be looked through, and the ones the AI didn't flag can be
 * ticked in one go (AllCircuitsButton). Nothing here saves.
 */

type Props = Omit<ReviewHandlers, "onCheck"> & {
  certType: CaptureCertType;
  biz: Biz;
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

/** The width the form is laid out at before it's scaled to the screen. */
const DOC_W = 900;
/** Room on the right of the page for the tick and pen (wide screens). */
const GUTTER = 64;
/** A ticked part's tick: its size and inset at full page size (scaled with the page,
 *  never below the minimums), and its tap area with a mouse and on a phone. */
const TICK = { icon: 20, minIcon: 12, inset: 6, minInset: 3, hit: 28, touch: 32 };

/** `head`: the height of the dark section title bar the part opens with, if any. */
type Box = { top: number; left: number; width: number; height: number; head: number };

/** The form never grows past this on a big screen. */
const MAX_SCALE = 1.12;

function useMin(px: number): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [px]);
  return on;
}

/** Tablet and up: the tick and pen sit beside the page. */
const useWide = () => useMin(768);
/** Desktop: the pen opens a panel beside the page (a tablet uses the bottom sheet). */
const useDesk = () => useMin(1024);

export default function CaptureDocument({
  certType,
  biz,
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
  const wide = useWide();
  const desk = useDesk();
  const parts = useMemo(() => buildCards(fields), [fields]);
  const checkedSet = useMemo(() => new Set(checked), [checked]);
  const row = useMemo(() => fieldsToCertRow(fields), [fields]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId && parts.some((p) => p.id === editingId) ? editingId : null;
  const firstOpen = parts.findIndex((p) => !checkedSet.has(p.id));
  const allDone = firstOpen === -1;
  const current = editing ?? (allDone ? null : parts[firstOpen].id);
  const currentPart = parts.find((p) => p.id === current) ?? null;
  const done = parts.filter((p) => checkedSet.has(p.id)).length;

  const flagsByPart = useMemo(() => {
    const out: Record<string, { key: string; reason: string }[]> = {};
    for (const [key, reason] of Object.entries(flags)) (out[cardOfFlag(key)] ??= []).push({ key, reason });
    return out;
  }, [flags]);
  const currentFlags = current ? flagsByPart[current] ?? [] : [];

  // Parts after the first unchecked one haven't been reached: they stay covered —
  // except, once the check reaches them, all the circuits, to look through.
  const bulk = circuitsToTick(parts, firstOpen, checkedSet, flagsByPart);
  const waiting = useMemo(
    () =>
      new Set(
        allDone
          ? []
          : parts
              .slice(firstOpen + 1)
              .filter((p) => !checkedSet.has(p.id) && !(bulk.onCircuits && p.kind === "circuit"))
              .map((p) => p.id),
      ),
    [parts, firstOpen, allDone, checkedSet, bulk.onCircuits],
  );
  const showBulk = bulk.ids.length > 1 && !editing;

  // Fit the page to the column; "zoom in" shows it at full size with a sideways scroll.
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const [frameW, setFrameW] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth));
    ro.observe(el);
    setFrameW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // Desktop with the panel open: the tick and pen are in the panel, so the page takes
  // their gutter too.
  const panelOpen = Boolean(editing && desk);
  const sheetOpen = Boolean(editing && !desk);
  const gutter = wide && !panelOpen ? GUTTER : 0;
  const fit = frameW ? Math.min(wide ? MAX_SCALE : 1, (frameW - gutter - 2) / DOC_W) : 0.6;
  const scale = zoomed ? Math.max(wide ? fit * 1.3 : fit, 0.85) : fit;

  // The desktop edit panel lines up with the page's content area (below the header,
  // inside the canvas gutter), so it never covers the header's buttons.
  const [area, setArea] = useState<{ top: number; bottom: number; right: number } | null>(null);
  useLayoutEffect(() => {
    if (!panelOpen) return;
    let box = frameRef.current?.parentElement ?? null;
    while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!box) return;
    const el = box;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setArea({
        top: r.top + parseFloat(getComputedStyle(el).paddingTop || "0"),
        bottom: window.innerHeight - r.bottom,
        right: document.documentElement.clientWidth - (r.left + el.clientLeft + el.clientWidth),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [panelOpen]);

  // Where each part sits on the page, relative to the stage the marks are drawn on.
  const [boxes, setBoxes] = useState<Record<string, Box[]>>({});
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const doc = docRef.current;
    if (!stage || !doc) return;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const next: Record<string, Box[]> = {};
      doc.querySelectorAll<HTMLElement>("[data-cert-part]").forEach((el) => {
        const id = el.dataset.certPart!;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const bar = el.firstElementChild?.matches("[data-cert-bar]") ? el.firstElementChild.getBoundingClientRect() : null;
        const head = bar ? Math.max(0, bar.bottom - r.top) : 0;
        (next[id] ??= []).push({ top: r.top - s.top, left: r.left - s.left, width: r.width, height: r.height, head });
      });
      setBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(doc);
    return () => ro.disconnect();
  }, [row, scale, certType]);

  // Bring the part being checked into view.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const el = current ? docRef.current?.querySelector(`[data-cert-part="${CSS.escape(current)}"]`) : null;
    el?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }, [current]);

  // With the edit open, bring the part into view: on a phone or tablet into the space
  // above the sheet; on a desktop beside the panel, once the page has re-fitted to its column.
  useEffect(() => {
    if (!editing) return;
    const t = window.setTimeout(() => {
      const el = docRef.current?.querySelector(`[data-cert-part="${CSS.escape(editing)}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: desk ? "center" : "start" });
    }, desk ? 120 : 0);
    return () => window.clearTimeout(t);
  }, [editing, desk]);

  // Phones (and a tablet's edit sheet): the demo's own floating buttons would sit over
  // the bar or sheet at the foot of the screen, so they step aside (app/demo/DemoOverlay).
  useEffect(() => {
    if (wide && !sheetOpen) return;
    const root = document.documentElement;
    root.dataset.demoOverlay = "off";
    return () => {
      delete root.dataset.demoOverlay;
    };
  }, [wide, sheetOpen]);

  function tick(id: string) {
    onCheckCard(id, true);
    setEditingId(null);
  }

  function tickCircuits() {
    onCheckAll(bulk.ids);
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

  const docW = DOC_W * scale;
  const cur = current ? boxes[current] ?? [] : [];
  const anchor = cur[0];
  const last = cur[cur.length - 1];
  const summary = currentPart ? summaryOf(currentPart, fields) : null;

  return (
    <div className="min-w-0">
      {/* How far through, and the zoom. */}
      <div className="mb-2.5 flex items-center gap-3">
        <div className="h-1 min-w-0 flex-1 rounded-sm bg-line">
          <div
            className="h-full rounded-sm bg-green-600 transition-[width] duration-300"
            style={{ width: `${(done / Math.max(1, parts.length)) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-[12px] font-medium tabular-nums text-muted">
          {done}/{parts.length}
        </span>
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink md:flex active:bg-ink/10"
          aria-label={zoomed ? "Fit the page" : "Zoom in"}
          title={zoomed ? "Fit the page" : "Zoom in"}
        >
          {zoomed ? <MagnifyingGlassMinus className="h-4 w-4" /> : <MagnifyingGlassPlus className="h-4 w-4" />}
        </button>
      </div>

      <div ref={frameRef} className="overflow-x-auto rounded-lg bg-well p-px">
        {/* Tablet and up: the page sits in the middle of the well, like a PDF viewer. */}
        <div ref={stageRef} className="relative md:mx-auto" style={{ width: docW + gutter }}>
          {/* The certificate — the printable form, filled live. Stays light, like the PDF. */}
          <div ref={docRef} style={{ width: DOC_W, zoom: scale }} className="space-y-3 py-2 text-[#111]">
            <CertForm type={certType} r={row} biz={biz} brand="#0d0d0d" />
          </div>

          {/* Parts not reached yet: covered until it's their turn. */}
          {Object.entries(boxes).flatMap(([id, bs]) =>
            waiting.has(id)
              ? bs.map((b, i) => (
                  <div
                    key={`${id}-veil-${i}`}
                    aria-hidden
                    className="pointer-events-none absolute bg-white/[0.93] transition-opacity duration-300"
                    style={{ top: b.top, left: b.left, width: b.width, height: b.height }}
                  />
                ))
              : [],
          )}

          {/* Ticked parts: a green tick on the page, which reopens the part. The tick
              scales with the page and sits just inside the top-right corner of the part,
              below its section title bar (centred on a short circuit row); its tap
              area fills that corner of the box, larger than the tick but never past
              the box's edge. */}
          {Object.entries(boxes).flatMap(([id, bs]) => {
            const b = bs[0];
            if (!checkedSet.has(id) || id === current || !b) return [];
            const k = Math.min(1, scale);
            const inset = Math.max(TICK.minInset, TICK.inset * k);
            const size = Math.max(TICK.minIcon, TICK.icon * k);
            const head = b.height - b.head >= size + 2 * inset ? b.head : 0;
            const h = b.height - head;
            const icon = Math.min(h - 2, size);
            const top = h < icon * 2.5 ? (h - icon) / 2 : inset;
            const hitW = Math.min(b.width, wide ? TICK.hit : TICK.touch);
            const hitH = Math.min(h, hitW);
            return [
              <button
                key={`${id}-tick`}
                type="button"
                onClick={() => setEditingId(id)}
                className="group absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
                style={{ top: b.top + head, left: b.left + b.width - hitW, width: hitW, height: hitH }}
                aria-label={`Checked: ${summaryOf(parts.find((p) => p.id === id)!, fields).eyebrow}. Reopen`}
                title="Change"
              >
                <span
                  className="absolute rounded-full bg-white text-green-600 transition-transform group-hover:scale-110"
                  style={{ top, right: inset, width: icon, height: icon }}
                >
                  <CheckCircle className="block h-full w-full" weight="fill" />
                </span>
              </button>,
            ];
          })}

          {/* The part being checked: outlined. */}
          {cur.map((b, i) => (
            <div
              key={`cur-${i}`}
              aria-hidden
              className="pointer-events-none absolute rounded-[3px] bg-amber-300/15 outline outline-2 outline-offset-2 outline-ink"
              style={{ top: b.top, left: b.left, width: b.width, height: b.height }}
            />
          ))}

          {/* Wide screens: the tick and pen right beside it. */}
          {wide && anchor && currentPart && !editing ? (
            <div className="absolute flex flex-col gap-2" style={{ top: anchor.top, left: docW + 12 }}>
              <TickButton editing={Boolean(editing)} onClick={() => tick(currentPart.id)} />
              {editing ? null : <PenButton onClick={() => setEditingId(currentPart.id)} />}
            </div>
          ) : null}

          {/* Wide screens: what the AI flagged on this part, then its boxes when the pen is open. */}
          {wide && last && currentPart && currentFlags.length && !editing ? (
            <div
              className="absolute z-10 rounded-lg border border-line bg-paper p-4 shadow-soft"
              style={{ top: last.top + last.height + 8, left: Math.max(0, last.left), width: Math.min(last.width, docW) }}
            >
              <ul className="space-y-1.5">
                {currentFlags.map((f) => (
                  <li key={f.key}>
                    <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* A part with nowhere on this form (or a phone): the bar at the foot of the screen. */}
      {currentPart && (!wide || !anchor) && !editing ? (
        <div className="sticky bottom-2 z-20 mt-3 rounded-xl border border-line bg-paper p-3 shadow-lift">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium text-faint">{summary?.eyebrow}</p>
              <p className="truncate text-[14px] font-semibold text-ink">{summary?.line}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {editing ? null : <PenButton onClick={() => setEditingId(currentPart.id)} />}
              <TickButton editing={Boolean(editing)} onClick={() => tick(currentPart.id)} />
            </div>
          </div>
          {currentFlags.length ? (
            <ul className="mt-2.5 space-y-1.5 border-t border-line pt-2.5">
              {currentFlags.map((f) => (
                <li key={f.key}>
                  <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                </li>
              ))}
            </ul>
          ) : null}
          {showBulk ? (
            <AllCircuitsButton
              count={bulk.ids.length}
              flagged={bulk.flagged}
              onClick={tickCircuits}
              className="mt-2.5 border-t border-line pt-2.5"
            />
          ) : null}
        </div>
      ) : null}

      {/* Wide screens (the tick and pen are beside the page): the circuits' one tick
          waits at the foot while they're looked through. */}
      {showBulk && wide && anchor ? (
        <div className="sticky bottom-2 z-20 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-paper p-3 shadow-lift">
          <p className="min-w-0 flex-1 text-[13px] text-muted">Looked through the circuits? Tick them in one go.</p>
          <AllCircuitsButton count={bulk.ids.length} flagged={bulk.flagged} onClick={tickCircuits} />
        </div>
      ) : null}

      {/* Desktop: the pen opens the part's boxes in a panel on the right of the content
          area (CaptureFlow makes room for it via [data-capture-panel]). It has its own
          scroll, so the certificate beside it scrolls as normal and updates as you type;
          nothing is pinned over the page. */}
      {panelOpen && currentPart ? (
        <div
          role="dialog"
          data-capture-panel
          aria-label={`Edit ${summary?.eyebrow ?? "part"}`}
          className="fixed z-30 flex w-[var(--capture-panel,360px)] flex-col rounded-lg border border-line bg-paper motion-safe:animate-[fadeIn_150ms_ease-out]"
          style={area ? { top: area.top, bottom: area.bottom, right: area.right } : { top: 16, bottom: 16, right: 16 }}
        >
          <div className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-5">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-faint">{summary?.eyebrow}</p>
              <p className="truncate text-[15px] font-semibold text-ink">{summary?.line}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {currentFlags.length ? (
            <ul className="mx-5 mb-3 space-y-1.5">
              {currentFlags.map((f) => (
                <li key={f.key}>
                  <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                </li>
              ))}
            </ul>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-5 pb-5">
            <CardBody card={currentPart} certType={certType} fields={fields} flags={flags} editing bare checked={checkedSet.has(currentPart.id)} {...h} />
          </div>
          <div className="shrink-0 border-t border-line p-4">
            <button
              type="button"
              onClick={() => tick(currentPart.id)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              <Check className="h-4 w-4" weight="bold" /> Done
            </button>
          </div>
        </div>
      ) : null}

      {/* Phones and tablets: the pen opens the part's boxes in a sheet that slides up
          from the bottom, so the certificate stays in view above it and updates as you type. */}
      {sheetOpen && currentPart ? (
        <>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setEditingId(null)}
            className="fixed inset-0 z-40 bg-black/20 motion-safe:animate-[fadeIn_150ms_ease-out]"
          />
          <div
            role="dialog"
            aria-label={`Edit ${summary?.eyebrow ?? "part"}`}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[62vh] flex-col rounded-t-2xl border-t border-line bg-paper shadow-lift motion-safe:animate-[capture-sheet-up_220ms_ease-out] md:mx-auto md:max-w-[640px] md:border-x"
          >
            <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line" aria-hidden />
            <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-medium text-faint">{summary?.eyebrow}</p>
                <p className="truncate text-[15px] font-semibold text-ink">{summary?.line}</p>
              </div>
              <TickButton editing onClick={() => tick(currentPart.id)} />
            </div>
            {currentFlags.length ? (
              <p className="mx-4 mb-2 flex items-center gap-1.5 text-[12px] text-amber-700">
                <Warning className="h-3.5 w-3.5 shrink-0" weight="fill" />
                {flagLabel(currentFlags[0].key)}: {currentFlags[0].reason}
              </p>
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto border-t border-line px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-0">
              <CardBody card={currentPart} certType={certType} fields={fields} flags={flags} editing bare checked={checkedSet.has(currentPart.id)} {...h} />
            </div>
          </div>
        </>
      ) : null}

      {/* Every part ticked. */}
      {allDone && !editing ? (
        <div className="sticky bottom-2 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-green-600/40 bg-paper p-3 shadow-lift">
          <CheckCircle className="h-6 w-6 shrink-0 text-green-600" weight="fill" />
          <p className="min-w-0 flex-1 text-[14px] font-semibold text-ink">All checked</p>
          <button
            type="button"
            onClick={onComplete}
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            <CheckCircle className="h-4 w-4" /> {saving ? "Saving…" : completeLabel}
          </button>
        </div>
      ) : null}

      <p className="mt-3 hidden text-[11.5px] text-faint md:block">Tick if right. Pen to change.</p>
    </div>
  );
}

function TickButton({ editing, onClick }: { editing: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={editing ? "Done, this part is right" : "This part is right"}
      title={editing ? "Done" : "It's right"}
      className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700"
    >
      <Check className="h-6 w-6" weight="bold" />
    </button>
  );
}

function PenButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Edit this part"
      title="Edit"
      className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10"
    >
      <Pencil className="h-5 w-5" />
    </button>
  );
}
