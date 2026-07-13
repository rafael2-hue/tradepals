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
    date: "2 July 2026",
    tag: "New",
    title: "SPARK, the office assistant",
    body: "Ask for anything a human can do on the web app: build a quote, chase an invoice, move a job, book the schedule. Around 70 actions, and it always shows you what it's about to do before it does it.",
  },
  {
    date: "28 June 2026",
    tag: "New",
    title: "Specialist certificates",
    body: "PAT testing, Fire alarm (BS 5839), Emergency lighting (BS 5266) and EV charger (BS 7671 §722) join EICR, EIC and Minor Works. Fill by voice on site or type in the office.",
  },
  {
    date: "24 June 2026",
    tag: "New",
    title: "Nine electrical calculators",
    body: "Cable size, voltage drop, max Zs, adiabatic, conduit fill, load & diversity, expected R1+R2, RCD disconnection times and lighting design. All grounded in the BS 7671 reference tables.",
  },
  {
    date: "20 June 2026",
    tag: "New",
    title: "RAMS packs",
    body: "Risk assessment and method statement from a standard electrical template, saved as a PDF you can send with the quote.",
  },
  {
    date: "14 June 2026",
    tag: "Improved",
    title: "Materials by voice",
    body: "Say the materials as you walk the job and they land as priced line items on the quote, then carry through to the invoice.",
  },
  {
    date: "8 June 2026",
    tag: "Improved",
    title: "One inbox",
    body: "Email, job threads and project comments in a single inbox, so the day starts in one place.",
  },
];

export default function WhatsNewPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1040px] px-6 pb-[70px] pt-[38px]">
        <p className="pb-2.5 text-[12.5px] font-semibold text-faint">What&apos;s new</p>
        <h1 className="pb-2.5 text-[31px] font-bold tracking-tight text-ink">
          Every week the tool gets sharper.
        </h1>
        <p className="max-w-[740px] text-[15px] leading-relaxed text-muted">
          What we&apos;ve shipped recently. The app updates itself, so everything below is
          already in your account.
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
              <span
                className={`mb-2 inline-block rounded-full border px-[9px] py-0.5 text-[11px] font-semibold ${
                  e.tag === "New" ? "border-green-600/35 text-green-600" : "border-line text-muted"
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
