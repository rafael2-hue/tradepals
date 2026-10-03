"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A feature list with one visual (the Gmail pattern): a column of short titles, each
 * with a rule down its left edge; the open one shows its detail and its picture.
 *
 * It steps through on its own so a visitor who only scrolls still sees every item —
 * the open item's rule fills as a progress bar — and stops for good the moment
 * anyone clicks, so it never moves something a person has just chosen. Nothing
 * auto-advances under `prefers-reduced-motion`, and it only runs while on screen.
 *
 * Palette-safe for the marketing gate: ink, line, muted and paper only (rule #2).
 */
export type FeatureTab = {
  title: string;
  body: ReactNode;
  visual: ReactNode;
};

const STEP_MS = 7000;

export default function FeatureTabs({
  items,
  visualSide = "left",
  className,
}: {
  items: FeatureTab[];
  /** Which side the picture sits on at `lg` and up. Below `lg` it's always on top. */
  visualSide?: "left" | "right";
  className?: string;
}) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const base = useId();

  // Only step through while the section is actually on screen.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setAuto(false);
  }, []);

  const running = auto && visible && items.length > 1;

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setActive((i) => (i + 1) % items.length), STEP_MS);
    return () => clearTimeout(t);
  }, [running, active, items.length]);

  const list = (
    <div className="flex flex-col gap-1" role="tablist" aria-orientation="vertical">
      {items.map((it, i) => {
        const open = i === active;
        return (
          <div key={it.title} className="relative pl-5">
            {/* The rule, and — on the open item while stepping — its progress fill. */}
            <span aria-hidden className="absolute bottom-0 left-0 top-0 w-[2px] bg-line" />
            {open ? (
              <span
                aria-hidden
                key={`${active}-${running}`}
                className="absolute left-0 top-0 w-[2px] bg-ink"
                style={
                  running
                    ? { height: "0%", animation: `feature-tab-fill ${STEP_MS}ms linear forwards` }
                    : { height: "100%" }
                }
              />
            ) : null}
            <button
              type="button"
              role="tab"
              id={`${base}-tab-${i}`}
              aria-selected={open}
              aria-controls={`${base}-panel`}
              onClick={() => {
                setAuto(false);
                setActive(i);
              }}
              className={cn(
                "w-full py-2.5 text-left text-[17px] font-medium leading-snug transition-colors",
                open ? "text-ink" : "text-muted hover:text-ink",
              )}
            >
              {it.title}
            </button>
            {open ? <div className="pb-3 text-[15px] leading-relaxed text-muted">{it.body}</div> : null}
          </div>
        );
      })}
    </div>
  );

  const picture = (
    <div
      role="tabpanel"
      id={`${base}-panel`}
      aria-labelledby={`${base}-tab-${active}`}
      className="min-w-0"
    >
      {/* Keyed by tab, so a scene plays its moment again each time its tab opens. */}
      <div key={active}>{items[active].visual}</div>
    </div>
  );

  return (
    <div
      ref={root}
      className={cn(
        "grid items-center gap-10 lg:gap-16",
        visualSide === "left" ? "lg:grid-cols-[1.25fr_1fr]" : "lg:grid-cols-[1fr_1.25fr]",
        className,
      )}
    >
      {visualSide === "left" ? (
        <>
          {picture}
          {list}
        </>
      ) : (
        <>
          <div className="order-2 lg:order-1">{list}</div>
          <div className="order-1 lg:order-2">{picture}</div>
        </>
      )}
    </div>
  );
}
