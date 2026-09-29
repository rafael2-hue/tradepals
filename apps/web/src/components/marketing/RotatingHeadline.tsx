"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * The homepage H1 — a fixed opening line with a **sliding phrase** underneath
 * that changes on a timer (the Relay hero treatment, founder call 18 Aug 2026).
 *
 * Why the phrase is its own BLOCK line rather than an inline slot: an inline
 * rotator has to animate its own width as the phrase changes, which either
 * shunts the rest of the sentence sideways on every tick or pins the line to the
 * longest phrase and leaves a hole. A block line has neither problem, and the
 * hero reads as two lines at every width — including 390px, which the marketing
 * gate measures.
 *
 * Motion, accessibility and layout rules this component holds:
 *
 * • **One height, always.** The rotating line is clipped to a single line box, so
 *   a longer phrase can never push the page down mid-animation. Keep phrases
 *   short enough not to wrap at 390px — a wrapped phrase is clipped, not stacked.
 * • **`prefers-reduced-motion` is honoured.** The phrase still changes (it
 *   carries meaning) but it cuts rather than slides.
 * • **Screen readers get the sentence once.** The animated spans are
 *   `aria-hidden`; a visually-hidden line carries the opening plus every phrase,
 *   so the heading is read in full and never re-announced on each tick.
 * • **Palette + type:** onyx text only, no blue (blue is money-only, CLAUDE.md
 *   #2). The size is declared here once — this is the site's one page-title
 *   scale, not an ad-hoc per-component size (#5).
 */
type Props = {
  /** The fixed opening line, e.g. "Leave site with the". No terminal period. */
  lead: string;
  /** The phrases that slide through. Each is a full ending, period included. */
  phrases: string[];
  /** Milliseconds each phrase holds. */
  interval?: number;
  className?: string;
};

export default function RotatingHeadline({
  lead,
  phrases,
  interval = 2400,
  className,
}: Props) {
  /** Counts transitions, not phrases: `tick === 0` is the first paint, which
   *  must NOT animate in, and every tick after it must. */
  const [tick, setTick] = useState(0);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setAnimate(!query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (phrases.length < 2) return;
    const id = window.setInterval(() => setTick((t) => t + 1), interval);
    return () => window.clearInterval(id);
  }, [phrases.length, interval]);

  const index = tick % phrases.length;
  const previous = (tick - 1 + phrases.length) % phrases.length;
  const moving = animate && tick > 0;

  return (
    <h1
      className={cn(
        "text-[clamp(2rem,4.8vw,3.25rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-ink",
        className,
      )}
    >
      <span aria-hidden>{lead}</span>
      <span className="tp-rotator" aria-hidden>
        {moving ? (
          <span key={`out-${tick}`} className="tp-rotator__phrase tp-rotator__phrase--out">
            {phrases[previous]}
          </span>
        ) : null}
        <span
          key={`in-${tick}`}
          className={cn("tp-rotator__phrase", moving && "tp-rotator__phrase--in")}
        >
          {phrases[index]}
        </span>
      </span>
      {/* The heading, read once and in full. */}
      <span className="sr-only">
        {lead} {phrases.join(" ")}
      </span>
    </h1>
  );
}
