import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import { PhotosInScene } from "@/components/marketing/scenes/capture";
import { DocumentsScene, JobsListScene, SparkScene, TeamScheduleScene } from "@/components/marketing/scenes/job";
import { Panel } from "@/components/marketing/StatPanel";
import { APP_SIGNUP_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Coming from Tradify or Commusoft? | TradePals",
  description:
    "The job management your firm runs, plus Capture on site. One price for the whole firm: Business is £59 a month plus VAT.",
};

/**
 * /switch (docs/copy/switch.md) — the evolved-not-alternative argument.
 *
 * This page names competitors, so the sourcing rules are stricter than anywhere
 * else on the site. DO NOT REMOVE any of the three:
 *
 *  1. Every price is the vendor's OWN published figure, linked, with one shared
 *     retrieval date (`PRICES_CHECKED`). Where a vendor withholds its price we
 *     say so and leave the cell empty — we never substitute a third-party
 *     estimate, because the blank is the actual argument. The table footnote
 *     carries the method and every caveat (tier used, floors, VAT).
 *  2. No vendor is ever named next to an assertion that it lacks a feature. We
 *     have not audited anyone's feature list.
 *  3. The honest-gaps section and the "pays more with us" section are not optional
 *     garnish. A comparison page that only lists wins reads as marketing. If
 *     this page has to get shorter again, cut prose — never a caveat, a source
 *     or a gap.
 *
 * Founder, 3 Oct 2026: Gmail's copy framework — at most two sentences under any
 * headline, the fine print included. Shorter sentences, never fewer caveats.
 *
 * Palette: no blue anywhere on this page. There is no money-moving action here.
 */

/** The one retrieval date. The price lede and its footnote both read it. */
const PRICES_CHECKED = "30 July 2026";

export default function SwitchPage() {
  return (
    <main className="flex-1">
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="Coming from another system"
            title="Keep the job management you know. Drop the per-person price."
            lede="The same shape of software your firm already runs, so nobody relearns their day. Business is £59 a month plus VAT for the whole firm, however many of you there are."
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started
            </a>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
        </div>
      </Section>

      {/* 2 · What stays the same. Names only — the argument is that the list is
          complete, not what each one does. */}
      <Section>
        <SectionHead title="Everything you use every day is already here." />
        <Card pad="roomy" className="mt-8">
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {SURFACES.map((s) => (
              <li key={s} className="text-[15px] font-medium text-ink">
                {s}
              </li>
            ))}
          </ul>
        </Card>
        <p className="mt-5 text-[14px] leading-relaxed text-muted">
          Certificates: EIC, EICR, Minor Works, PAT, fire alarm, emergency lighting, EV charger,
          Solar PV, battery storage, G98/G99.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <JobsListScene />
          <TeamScheduleScene />
        </div>
      </Section>

      {/* 3 · What is new */}
      <Section>
        <SectionHead title="These three are the reason to move." />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {NEW_THINGS.map((n) => (
            <Card key={n.title}>
              <p className="text-[15px] font-semibold text-ink">{n.title}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{n.body}</p>
            </Card>
          ))}
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <PhotosInScene />
          <SparkScene />
        </div>
      </Section>

      {/* 4 · What the subscriptions cost. Onyx panel, one table, scrollable on a
          phone. Every vendor name is an anchor, because the lede promises the
          figures are linked. The footnote is the caveat block — keep it whole. */}
      <Section>
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            title="Here is what the subscriptions cost."
            lede={`Each price is the vendor's own, linked, taken on ${PRICES_CHECKED}, and a blank means they publish none. The yearly columns are our arithmetic, set out below.`}
          />

          <div className="mt-10 -mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-panel-line">
                  {["Software", "Published price", "3 people, a year", "10 people", "25 people"].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-3 py-3 text-[12px] font-medium text-panel-muted first:pl-0 last:pr-0"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {VENDORS.map((v) => (
                  <tr key={v.name} className="border-b border-panel-line align-top last:border-b-0">
                    <th
                      scope="row"
                      className="px-3 py-4 pl-0 text-[14px] font-semibold text-panel-ink"
                    >
                      {v.href ? (
                        <a
                          href={v.href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
                        >
                          {v.name}
                        </a>
                      ) : (
                        v.name
                      )}
                    </th>
                    <td className="px-3 py-4 text-[13.5px] leading-relaxed text-panel-muted">
                      {v.price}
                    </td>
                    {v.sums.map((cell, i) => (
                      <td
                        key={i}
                        className={
                          v.emphasis
                            ? "px-3 py-4 text-[14px] font-semibold leading-relaxed text-panel-ink last:pr-0"
                            : "px-3 py-4 text-[13.5px] leading-relaxed text-panel-muted last:pr-0"
                        }
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-8 border-t border-panel-line pt-5 text-[13px] leading-relaxed text-panel-muted">
            Yearly figures are each vendor&apos;s per-user price × headcount × 12 (or its own yearly
            rate) on Tradify Pro, Powered Now Professional and Joblogic Standard, whose &ldquo;from
            £45&rdquo; makes those a floor, base plans only. Powered Now excludes VAT, Tradify and
            Joblogic don&apos;t say, Commusoft says it&apos;s built for six or more staff, and TradePals
            Business is £59 before VAT at any headcount.
          </p>
        </Panel>
      </Section>

      {/* 5 · Where our price turns against you. A caveat section — do not trim it
          away to save words. */}
      <Section>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <SectionHead
            title="One person running everything pays more with us."
            lede="Business is £59 a month whatever the headcount, and a single Tradify Pro seat is £37. From three people up, Business costs less than every per-person price in the table."
          />
          <div className="grid gap-8 sm:grid-cols-3 lg:grid-cols-1">
            <div>
              <h3 className="text-[15px] font-semibold text-ink">On your own?</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                Certify is £29 a month for one person doing only the certificates.
              </p>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-ink">Card payments</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                Invoices paid by card through the app carry 3.9%, and cash or bank transfer carry none. Card
                payments cost money on any software:{" "}
                <a
                  href="https://stripe.com/gb/pricing"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-medium text-ink underline decoration-line underline-offset-2"
                >
                  Stripe&apos;s published UK rate
                </a>{" "}
                is 1.5% plus 20p.
              </p>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-ink">Network jobs</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                A job passed through our network carries its referral cut.
              </p>
            </div>
          </div>
        </div>
      </Section>

      {/* 6 · The honest gaps. No illustration — softening this section defeats it. */}
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead
            title="Here is what we do not have yet."
            lede="If one of these is how your firm runs, do not move yet."
          />
          <div className="space-y-3">
            {GAPS.map((g) => (
              <Accordion key={g.q} q={g.q} a={g.a} />
            ))}
          </div>
        </div>
      </Section>

      {/* 7 · Migration */}
      <Section>
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHead
              title="Here is what happens to your data."
              lede="There is no importer, because moving half-finished jobs between systems is how details get lost. Everything exports to CSV from its list page, so nothing is trapped."
            />
            <ol className="mt-8 space-y-3">
              {MIGRATION.map((step, i) => (
                <li key={step} className="flex gap-4 text-[15px] leading-relaxed text-ink">
                  <span className="mt-0.5 shrink-0 text-[13px] font-semibold tabular-nums text-faint">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <DocumentsScene />
        </div>
      </Section>

      {/* 8 · Close. Onyx panel, no blue — this is not a money action. */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Try it on one job before you decide anything.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-panel-muted">
            If it does not fit, you have lost an afternoon and no money.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-paper px-5 py-3 text-[15px] font-semibold text-ink transition-opacity hover:opacity-90"
            >
              Get started
            </a>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:bg-panel-line"
            >
              Try the live demo
            </Link>
          </div>
        </Panel>
      </Section>
    </main>
  );
}

/** The one accordion row, used by the gaps list. */
function Accordion({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl border border-line bg-paper px-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {q}
        <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
          +
        </span>
      </summary>
      <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">{a}</p>
    </details>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Content. Every line below traces to docs/copy/switch.md, which carries the
// file:line evidence for each product claim and the retrieval date for each price.
// ─────────────────────────────────────────────────────────────────────────────

/** Section 2 — the working day, surface by surface (`src/lib/nav.ts`). */
const SURFACES = [
  "Jobs",
  "Schedule",
  "Customers",
  "Projects",
  "Quotes",
  "Invoices",
  "Inbox",
  "Certificates",
  "Field tools",
  "Team",
  "Reporting",
  "Documents",
];

/**
 * Section 3 — the three capabilities the category framing rests on. Voice fills
 * quotes and certificates, never invoices. The electrician reviews and signs.
 */
const NEW_THINGS = [
  {
    title: "You say it on site.",
    body: "Describe the job out loud and the form fills in. Certificates, field tools and quotes, all checked by you before they save.",
  },
  {
    title: "Photograph the board.",
    body: "Installation details, a test row per way, observations coded C1, C2, C3 or FI. A draft you correct and sign.",
  },
  {
    title: "The assistant does the admin.",
    body: "Ask it to invoice a job or reassign tomorrow's callout. Seventy actions, each waiting on your Confirm.",
  },
];

/**
 * Section 4 — the price table. `href` is the vendor's own pricing page; a row
 * without a published figure gets no invented one. All four pages retrieved on
 * PRICES_CHECKED.
 */
const VENDORS: {
  name: string;
  href?: string;
  price: string;
  sums: [string, string, string];
  emphasis?: boolean;
}[] = [
  {
    name: "Tradify",
    href: "https://www.tradifyhq.com/en-gb/pricing",
    price: "Lite £34, Pro £37, Plus £44 per user monthly",
    sums: ["£1,332", "£4,440", "£11,100"],
  },
  {
    name: "Powered Now",
    href: "https://www.powerednow.com/pricing",
    price: "Business £28, Professional £32, Premium £40 per user monthly. £280, £320, £400 yearly",
    sums: ["£960", "£3,200", "£8,000"],
  },
  {
    name: "Joblogic",
    href: "https://www.joblogic.com/pricing/",
    price: "Standard from £45 per user monthly, billed annually. Premium and Enterprise unpublished",
    sums: ["£1,620+", "£5,400+", "£13,500+"],
  },
  {
    name: "Commusoft",
    href: "https://www.commusoft.com/en-gb/plans/",
    price: "No price published anywhere",
    sums: ["—", "—", "—"],
  },
  {
    name: "TradePals",
    price: "Business £59 a month for the whole firm, plus VAT. 3.9% on invoices paid by card through the app",
    sums: ["£708", "£708", "£708"],
    emphasis: true,
  },
];

/** Section 6 — what we do not have. Every "not built" re-tested against the repo. */
const GAPS = [
  {
    q: "Timesheets and time tracking",
    a: "Not built. If payroll runs off hours in your software, we cannot do it.",
  },
  {
    q: "Job costing",
    a: "No cost tracked against a job, so no profit-per-job figure.",
  },
  {
    q: "Stock control and purchase orders",
    a: "Not built. No van stock, no goods-in, no supplier orders.",
  },
  {
    q: "Parts ordering",
    a: "A preview only: the screen says coming soon. Ordering is not built, so do not plan around it.",
  },
  {
    q: "Repeating jobs",
    a: "Not switched on yet. If your work is mostly recurring contracts, wait for us.",
  },
  {
    q: "Accounting",
    a: "Three integrations: Xero, QuickBooks and FreeAgent. Sage is not one of them.",
  },
  {
    q: "Certificate breadth",
    a: "A form-library vendor will have forms we do not. Check our list first.",
  },
  { q: "Android", a: "iPhone only. Android is not launched." },
  { q: "Importing your old data", a: "No importer. The next section is the manual path." },
];

/** Section 7 — the manual path, because there is no importer. */
const MIGRATION = [
  "Leave the old system running.",
  "Finish open jobs where they started.",
  "Start every new enquiry here.",
  "Add customers as the work comes in.",
  "Keep the old export as your archive.",
];
