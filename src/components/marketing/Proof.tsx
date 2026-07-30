import Section from "./Section";

/**
 * WEB-315 proof — a stats band of product truths + testimonials.
 *
 * ⚠️ NOT MOUNTED. Nothing imports this component today. Do NOT compose it into a
 * page without re-checking every string below first:
 *   • the testimonials are PLACEHOLDER copy, not real electrician quotes;
 *   • "2 min from voice note to a sent quote" is not in docs/copy/stats-verified.md,
 *     so by that file's own rule it cannot go on the site;
 *   • the £0 line said "start on the free tier". There are no tiers and no plans
 *     (WEB-326 removed every tier gate), so that phrasing invents a structure the
 *     product does not have. Fixed here so the landmine cannot be shipped by
 *     someone who mounts the component without reading it.
 */

const STATS = [
  { value: "2 min", label: "from voice note to a sent quote" },
  { value: "1 tap", label: "from quote to invoice with a pay link" },
  { value: "BS 7671", label: "18th Edition certificates built in" },
  { value: "£0", label: "to download, and free to use" },
];

const TESTIMONIALS = [
  {
    quote:
      "The quote was in the customer's inbox before I was back in the van. That used to be an evening job.",
    name: "Placeholder — sole trader, Cardiff",
  },
  {
    quote:
      "I used to lose every Sunday to paperwork. Now the invoice and the cert are done on site with the tester still warm.",
    name: "Placeholder — two-van firm, Leeds",
  },
  {
    quote:
      "First tool that actually follows how a job runs: quote, do the work, invoice, cert, paid. Nothing extra.",
    name: "Placeholder — contractor, Manchester",
  },
];

export default function Proof() {
  return (
    <Section id="proof">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.value}>
            <dt className="sr-only">{s.label}</dt>
            <dd className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {s.value}
            </dd>
            <p className="mt-2 max-w-[16rem] text-[14px] leading-snug text-muted">
              {s.label}
            </p>
          </div>
        ))}
      </dl>

      <div className="mt-16 grid gap-5 md:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <figure
            key={t.name}
            className="rounded-xl border border-line bg-paper p-6 shadow-soft"
          >
            <blockquote className="text-[15px] leading-relaxed text-ink">
              “{t.quote}”
            </blockquote>
            <figcaption className="mt-4 text-[13px] text-faint">{t.name}</figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}
