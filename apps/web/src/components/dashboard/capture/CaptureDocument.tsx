"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle, MagnifyingGlassMinus, MagnifyingGlassPlus, Pencil } from "@/lib/icons";
import { CertForm, type Biz } from "@/components/cert-pdf/CertForms";
import type { CertEditFields } from "@/lib/certificates-types";
import { buildCards, cardOfFlag, fieldsToCertRow, type CaptureCertType } from "@/lib/capture";
import { FlagNote, type ReviewHandlers } from "./CaptureReview";
import { CardBody, flagLabel, summaryOf } from "./CaptureSteps";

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
 * A ticked part's tick on the page reopens it. Nothing here saves.
 */

type Props = Omit<ReviewHandlers, "onCheck"> & {
  certType: CaptureCertType;
  biz: Biz;
  fields: CertEditFields;
  flags: Record<string, string>;
  checked: string[];
  onCheckCard: (id: string, value: boolean) => void;
  onComplete: () => void;
  completeLabel: string;
  saving: boolean;
};

/** The width the form is laid out at before it's scaled to the screen. */
const DOC_W = 900;
/** Room on the right of the page for the tick and pen (wide screens). */
const GUTTER = 64;

type Box = { top: number; left: number; width: number; height: number };

function useWide(): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export default function CaptureDocument({
  certType,
  biz,
  fields,
  flags,
  checked,
  onCheckCard,
  onComplete,
  completeLabel,
  saving,
  ...h
}: Props) {
  const wide = useWide();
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
  // Parts after the first unchecked one haven't been reached: they stay covered.
  const waiting = useMemo(
    () => new Set(allDone ? [] : parts.slice(firstOpen + 1).filter((p) => !checkedSet.has(p.id)).map((p) => p.id)),
    [parts, firstOpen, allDone, checkedSet],
  );

  const flagsByPart = useMemo(() => {
    const out: Record<string, { key: string; reason: string }[]> = {};
    for (const [key, reason] of Object.entries(flags)) (out[cardOfFlag(key)] ??= []).push({ key, reason });
    return out;
  }, [flags]);
  const currentFlags = current ? flagsByPart[current] ?? [] : [];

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
  const gutter = wide ? GUTTER : 0;
  const fit = frameW ? Math.min(1, (frameW - gutter - 2) / DOC_W) : 0.6;
  const scale = zoomed ? Math.max(fit, 0.85) : fit;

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
        (next[id] ??= []).push({ top: r.top - s.top, left: r.left - s.left, width: r.width, height: r.height });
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
          {done} of {parts.length} checked
        </span>
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-paper text-muted shadow-button hover:text-ink"
          aria-label={zoomed ? "Fit the page" : "Zoom in"}
          title={zoomed ? "Fit the page" : "Zoom in"}
        >
          {zoomed ? <MagnifyingGlassMinus className="h-4 w-4" /> : <MagnifyingGlassPlus className="h-4 w-4" />}
        </button>
      </div>

      <div ref={frameRef} className="overflow-x-auto rounded-lg bg-well p-px">
        <div ref={stageRef} className="relative" style={{ width: docW + gutter }}>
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

          {/* Ticked parts: a green tick on the page, which reopens the part. */}
          {Object.entries(boxes).flatMap(([id, bs]) =>
            checkedSet.has(id) && id !== current && bs[0]
              ? [
                  <button
                    key={`${id}-tick`}
                    type="button"
                    onClick={() => setEditingId(id)}
                    className="absolute flex items-center justify-center rounded-full bg-white text-green-600 shadow-button transition-transform hover:scale-110"
                    style={{
                      top: bs[0].top + Math.min(4, bs[0].height / 4),
                      left: bs[0].left + bs[0].width - 26,
                      width: 22,
                      height: 22,
                    }}
                    aria-label={`Checked: ${summaryOf(parts.find((p) => p.id === id)!, fields).eyebrow}. Reopen`}
                    title="Checked. Tap to change"
                  >
                    <CheckCircle className="h-[22px] w-[22px]" weight="fill" />
                  </button>,
                ]
              : [],
          )}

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
          {wide && anchor && currentPart ? (
            <div className="absolute flex flex-col gap-2" style={{ top: anchor.top, left: docW + 12 }}>
              <TickButton editing={Boolean(editing)} onClick={() => tick(currentPart.id)} />
              {editing ? null : <PenButton onClick={() => setEditingId(currentPart.id)} />}
            </div>
          ) : null}

          {/* Wide screens: what the AI flagged on this part, then its boxes when the pen is open. */}
          {wide && last && currentPart && (currentFlags.length || editing) ? (
            <div
              className="absolute z-10 rounded-lg border border-line bg-paper p-4 shadow-soft"
              style={{ top: last.top + last.height + 8, left: Math.max(0, last.left), width: Math.min(last.width, docW) }}
            >
              {editing ? (
                <CardBody card={currentPart} fields={fields} flags={flags} editing checked={checkedSet.has(currentPart.id)} {...h} />
              ) : (
                <ul className="space-y-1.5">
                  {currentFlags.map((f) => (
                    <li key={f.key}>
                      <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* A part with nowhere on this form (or a phone): the bar at the foot of the screen. */}
      {currentPart && (!wide || !anchor) ? (
        <div className="sticky bottom-2 z-20 mt-3 rounded-xl border border-line bg-paper p-3 shadow-lift">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium text-faint">{summary?.eyebrow}</p>
              <p className="truncate text-[14px] font-semibold text-ink">{summary?.line}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {editing ? null : <PenButton onClick={() => setEditingId(currentPart.id)} />}
              <TickButton editing={Boolean(editing)} onClick={() => tick(currentPart.id)} />
            </div>
          </div>
          {editing || currentFlags.length ? (
            <div className="mt-3 max-h-[45vh] overflow-y-auto border-t border-line pt-3">
              {editing ? (
                <CardBody card={currentPart} fields={fields} flags={flags} editing checked={checkedSet.has(currentPart.id)} {...h} />
              ) : (
                <ul className="space-y-1.5">
                  {currentFlags.map((f) => (
                    <li key={f.key}>
                      <FlagNote reason={`${flagLabel(f.key)}: ${f.reason}`} onResolve={() => h.onResolve(f.key)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Every part ticked. */}
      {allDone && !editing ? (
        <div className="sticky bottom-2 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-green-600/40 bg-paper p-3 shadow-lift">
          <CheckCircle className="h-6 w-6 shrink-0 text-green-600" weight="fill" />
          <p className="min-w-0 flex-1 text-[14px] font-semibold text-ink">Every part checked</p>
          <button
            type="button"
            onClick={onComplete}
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-semibold text-paper shadow-button transition-colors hover:bg-ink-700 disabled:opacity-60"
          >
            <CheckCircle className="h-4 w-4" /> {saving ? "Saving…" : completeLabel}
          </button>
        </div>
      ) : null}

      <p className="mt-3 text-[11.5px] text-faint">
        Tick a part if it&apos;s right, or use the pen to change it. Tap a green tick on the page to go back to a part.
      </p>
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
      className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-600 text-white shadow-button transition-colors hover:bg-green-700"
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
      className="flex h-12 w-12 items-center justify-center rounded-lg border border-line bg-paper text-ink shadow-button transition-colors hover:bg-canvas"
    >
      <Pencil className="h-5 w-5" />
    </button>
  );
}
