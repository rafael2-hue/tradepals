import Section from "./Section";

/**
 * WEB-315 trust strip — the standards the product is built around. These are
 * the standards we speak, not memberships we hold: no NICEIC/NAPIT logos
 * unless/until the business actually carries them.
 */

const STANDARDS = [
  "BS 7671 · 18th Edition",
  "EICR",
  "EIC",
  "Minor Works",
  "Built in the UK",
];

export default function TrustStrip() {
  return (
    <Section rhythm="tight" aria-label="Standards">
      <div className="flex flex-col items-center gap-4 border-y border-line py-8">
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-faint">
          Built around the standards you work to
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          {STANDARDS.map((s) => (
            <li
              key={s}
              className="rounded-md border border-line px-3 py-1.5 text-[13px] font-medium text-muted"
            >
              {s}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
