import type { ReactNode } from "react";
import Section from "./Section";

/**
 * WEB-315 security/trust — three quiet claims, each one true. Glyphs follow
 * the illustration stroke system (1.5, round, ink) — neutral, never blue.
 */

const glyph = {
  fill: "none",
  stroke: "var(--color-ink)",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const ITEMS: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: "Payments by Stripe",
    body: "Card payments run through Stripe and land in your own account. We never hold your money.",
    icon: (
      <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden>
        <rect x={3} y={7} width={22} height={15} rx={2.5} {...glyph} />
        <path d="M3 12 H25" {...glyph} />
        <path d="M7 17.5 H13" {...glyph} />
      </svg>
    ),
  },
  {
    title: "Your data stays yours",
    body: "Your customers, quotes, invoices and certificates belong to you, not to us.",
    icon: (
      <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden>
        <path d="M14 3 L23 7 V13 C23 19 19 23 14 25 C9 23 5 19 5 13 V7 Z" {...glyph} />
        <path d="M10.5 13.5 l2.5 2.5 l4.5 -5" {...glyph} />
      </svg>
    ),
  },
  {
    title: "Built in the UK",
    body: "Made for UK trades: BS 7671 certificates, UK-style quotes and invoices, and support that knows the job.",
    icon: (
      <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden>
        <path d="M14 25 C14 25 6 17.5 6 11.5 A8 8 0 1 1 22 11.5 C22 17.5 14 25 14 25 Z" {...glyph} />
        <circle cx={14} cy={11.5} r={3} {...glyph} />
      </svg>
    ),
  },
];

export default function Security() {
  return (
    <Section id="security">
      <div className="max-w-2xl">
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-faint">
          Security &amp; trust
        </p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Boring where it matters
        </h2>
      </div>

      <div className="mt-12 grid gap-10 md:grid-cols-3">
        {ITEMS.map((item) => (
          <div key={item.title}>
            {item.icon}
            <h3 className="mt-4 text-[17px] font-semibold text-ink">{item.title}</h3>
            <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-muted">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}
