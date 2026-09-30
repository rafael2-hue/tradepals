import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "What's new | TradePals",
  description:
    "What we've shipped recently. The app updates itself, so everything here is already in your account.",
};

/**
 * What's new (WEB-325, mock 07) — the public changelog: date rail left,
 * New/Improved tag chips, entries verbatim from the mock.
 */
const ENTRIES = [
  {
    date: "30 September 2026",
    tag: "New",
    title: "Capture fills the certificate from your photos.",
    body: "Photograph the board, the circuit chart and your test sheet. Capture fills in the EICR, EIC or Minor Works, flags anything it isn't sure of, and saves it on the job once you've checked each section.",
  },
  {
    date: "2 July 2026",
    tag: "New",
    title: "SPARK, the office assistant, is here.",
    body: "Ask for anything a human can do on the web app: build a quote, chase an invoice, move a job, book the schedule. Around 70 actions, and it always shows you what it's about to do before it does it.",
  },
  {
    date: "28 June 2026",
    tag: "New",
    title: "Specialist certificates arrived.",
    body: "PAT testing, Fire alarm (BS 5839), Emergency lighting (BS 5266) and EV charger (BS 7671 §722) join EICR, EIC and Minor Works. Fill by voice on site or type in the office.",
  },
  {
    date: "24 June 2026",
    tag: "New",
    title: "Nine electrical calculators landed.",
    body: "Cable size, voltage drop, max Zs, adiabatic, conduit fill, load & diversity, expected R1+R2, RCD disconnection times and lighting design. All grounded in the BS 7671 reference tables.",
  },
  {
    date: "20 June 2026",
    tag: "New",
    title: "RAMS packs are on the tool shelf.",
    body: "Risk assessment and method statement from a standard electrical template, saved as a PDF you can send with the quote.",
  },
  {
    date: "14 June 2026",
    tag: "Improved",
    title: "Spoken materials arrive as priced quote lines.",
    body: "Say the materials as you walk the job and they land as line items with quantities and prices on the quote, then carry through to the invoice.",
  },
  {
    date: "8 June 2026",
    tag: "Improved",
    title: "Email, jobs and project comments share one inbox.",
    body: "Email, job threads and project comments in a single inbox, so the day starts in one place.",
  },
];

export default function WhatsNewPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1040px] px-6 pb-[70px] pt-[38px]">
        <p className="pb-2.5 text-[12.5px] font-semibold text-faint">What&apos;s new</p>
        {/* Do NOT put a cadence promise back in this heading. It read "Every week the
            tool gets sharper." while the newest entry below was four weeks old, which
            the page disproved to anyone who scrolled (plan §9). Dates first, claims
            never. */}
        <h1 className="pb-2.5 text-[31px] font-bold tracking-tight text-ink">
          What has shipped, and when.
        </h1>
        <p className="max-w-[740px] text-[15px] leading-relaxed text-muted">
          The app updates itself, so everything below is already in your account. Each date
          is the day that change went live.
        </p>

        {ENTRIES.map((e, i) => (
          <div
            key={e.date + e.title}
            className={`grid gap-3 py-7 sm:grid-cols-[150px_1fr] sm:gap-7 ${
              i === 0 ? "mt-[26px]" : "border-t border-line"
            }`}
          >
            <p className="pt-[3px] text-[12.5px] font-medium text-faint">{e.date}</p>
            <div>
              {/* Onyx and white only — the chips used to be `text-green-600`, a fourth
                  hue against design rule #2. New reads as a filled chip, Improved as an
                  outlined one, so the two still separate at a glance without a colour. */}
              <span
                className={`mb-2 inline-block rounded-md border px-[9px] py-0.5 text-[11px] font-semibold ${
                  e.tag === "New"
                    ? "border-ink bg-ink text-paper"
                    : "border-line text-muted"
                }`}
              >
                {e.tag}
              </span>
              <h2 className="pb-1.5 text-base font-semibold text-ink">{e.title}</h2>
              <p className="max-w-[680px] text-[13.5px] leading-relaxed text-muted">{e.body}</p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
