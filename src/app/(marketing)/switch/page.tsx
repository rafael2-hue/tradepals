import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import ShotFrame from "@/components/marketing/ShotFrame";
import { Panel } from "@/components/marketing/StatPanel";
import { APP_SIGNUP_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Coming from Tradify or Commusoft? | TradePals",
  description:
    "The same job management your firm already runs, plus voice on site and AI-drafted certificate observations. No subscription. 3.9% only on paid invoices.",
};

/**
 * /switch (docs/copy/switch.md) — the evolved-not-alternative argument.
 *
 * This page names competitors, so the sourcing rules are stricter than anywhere
 * else on the site:
 *
 *  1. Every price is the vendor's OWN published figure, linked, with one shared
 *     retrieval date (`PRICES_CHECKED`). Where a vendor withholds its price we
 *     say so and leave the cell empty — we never substitute a third-party
 *     estimate, because the blank is the actual argument.
 *  2. No vendor is ever named next to an assertion that it lacks a feature. We
 *     have not audited anyone's feature list. The generational framing in the
 *     hero is a category statement, not a per-vendor audit.
 *  3. The honest-gaps section is not optional garnish. A comparison page that
 *     only lists wins reads as marketing and gets checked by exactly the kind of
 *     buyer we want.
 *
 * Palette: no blue anywhere on this page. There is no money-moving action here.
 */

/** The one retrieval date. Section 4's footnote and the closing line both read it. */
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
            title="Keep the job management you know. Drop the subscription."
            lede="TradePals runs jobs, the schedule, customers, quotes, invoices, your team, reporting and documents. It is the same shape of software your firm already uses, so nobody has to relearn their day."
          />
          <p className="mt-5 max-w-3xl text-[16px] leading-relaxed text-muted">
            It adds three things that generation of software cannot do. You speak the paperwork on
            site instead of typing it at the kitchen table. You photograph a board and the
            observations come back coded. And an assistant does the admin rather than describing how
            to do it.
          </p>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-muted">
            There are no seats to buy and no plans to choose between. You pay 3.9% when a customer
            pays an invoice through the app, and nothing the rest of the time.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </a>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-4 text-[13px] text-faint">No card. No trial clock. Nothing to cancel.</p>
        </div>
      </Section>

      {/* 2 · What stays the same */}
      <Section id="what-stays">
        <SectionHead
          eyebrow="What stays the same"
          title="Everything you use every day is already here."
          lede="Switching job-management software fails when the new one is missing a surface the firm depends on. So before anything else, here is the whole working day, and where it lives."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {SURFACES.map((s) => (
            <Card key={s.name} pad="tight">
              <p className="text-[15px] font-semibold text-ink">{s.name}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
            </Card>
          ))}
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <ShotFrame
            src="/screenshots/app-dashboard-jobs-desktop.png"
            label="The jobs list, with status, assignee and value per job"
            ratio="16 / 10"
          />
          <ShotFrame
            src="/screenshots/app-dashboard-schedule-desktop.png"
            label="The schedule, filtered by engineer"
            ratio="16 / 10"
          />
        </div>
      </Section>

      {/* 3 · What is new */}
      <Section id="what-is-new">
        <SectionHead
          eyebrow="What is new"
          title="These three are the reason to move."
          lede="The surfaces above are what a firm expects any job-management package to have. These three sit on top of them."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {NEW_THINGS.map((n) => (
            <Card key={n.title}>
              <p className="text-[15px] font-semibold text-ink">{n.title}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{n.body}</p>
            </Card>
          ))}
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <ShotFrame
            src="/screenshots/app-dashboard-certificates-new-desktop.png"
            label="A certificate filled from a photograph of the board, with the observations coded and open for correction"
            ratio="16 / 10"
          />
          <ShotFrame
            src="/screenshots/app-dashboard-assistant-desktop.png"
            label="SPARK proposing an action, waiting on Confirm"
            ratio="16 / 10"
          />
        </div>
      </Section>

      {/* 4 · What the subscriptions cost. Onyx panel, one table, scrollable on a
          phone — six columns will not fit 390px. Every vendor name is an anchor,
          because the body promises the figures are linked. */}
      <Section id="what-it-costs">
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            eyebrow="What the subscriptions cost"
            title="Here is what the subscriptions cost."
            lede={`Every figure below is the vendor's own published price, taken from their own pricing page on ${PRICES_CHECKED} and linked so you can check it. Where a vendor does not publish a price, we have not put one in. That blank is the point.`}
          />

          <div className="mt-10 -mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[46rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-panel-line">
                  {["Software", "Published price", "How it is charged", "3 people", "10 people", "25 people"].map(
                    (h) => (
                      <th
                        key={h}
                        scope="col"
                        className="px-3 py-3 text-[12px] font-medium text-panel-muted first:pl-0 last:pr-0"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {VENDORS.map((v) => (
                  <tr key={v.name} className="border-b border-panel-line align-top last:border-b-0">
                    <th scope="row" className="px-3 py-4 pl-0 text-[14px] font-semibold text-panel-ink">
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
                    <td className="px-3 py-4 text-[13.5px] leading-relaxed text-panel-muted">
                      {v.charged}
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
            Prices as published by each vendor on {PRICES_CHECKED}. Annual figures are the published
            per-user price multiplied by headcount and by twelve months, or by the vendor&apos;s own
            annual rate where they publish one. Joblogic publishes Standard as &ldquo;from
            £45&rdquo;, so its figures are a floor, not a quote. Base plans only: optional extras a
            vendor sells on top are not counted. Powered Now states its prices exclude VAT. Tradify
            and Joblogic do not say either way.
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-panel-muted">
            Commusoft&apos;s own site states it is &ldquo;specifically designed for businesses with 6
            or more staff&rdquo;.
          </p>
        </Panel>
      </Section>

      {/* 5 · The sums */}
      <Section id="the-sums">
        <SectionHead
          eyebrow="The sums"
          title="Here are the sums, so you can check them."
          lede="Nobody should take a price comparison on trust. Multiply the vendor's published per-user price by your headcount and by twelve. That is it. None of them publishes a volume discount on the tier priced here, so the number scales in a straight line with the number of people you employ."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {SUMS.map((s) => (
            <Card key={s.title} className="flex flex-col">
              <p className="text-[15px] font-semibold text-ink">{s.title}</p>
              <ul className="mt-3 space-y-2.5">
                {s.lines.map((l) => (
                  <li key={l} className="text-[14px] leading-relaxed text-muted">
                    {l}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-[15px] leading-relaxed text-ink">
          Add a person to a subscription and the bill goes up. Add a person here and it does not.
        </p>
      </Section>

      {/* 6 · Where the fee turns against you */}
      <Section id="break-even">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <SectionHead
            title="There is a point where 3.9% costs more than a subscription."
            lede="We would rather you heard this from us than worked it out three months in. Divide a yearly subscription by 0.039 and you get the amount of card-paid invoicing at which our fee matches what you are paying now. Below that line we are cheaper. Above it, a per-seat subscription is cheaper, and you should say so to us."
          />
          <div>
            <ul className="space-y-3">
              {BREAK_EVEN.map((b) => (
                <li key={b} className="text-[15px] leading-relaxed text-ink">
                  {b}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[15px] leading-relaxed text-muted">
              Two things move that line, and both are in your hands. The fee applies only to invoices
              your customer pays through the app, so anything settled by bank transfer or cash
              carries no fee at all. And taking a card payment costs money whatever software you use:{" "}
              <a
                href="https://stripe.com/gb/pricing"
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-ink underline decoration-line underline-offset-2"
              >
                Stripe&apos;s published rate
              </a>{" "}
              for a standard UK card is 1.5% plus 20p.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">
              On a £1,000 invoice paid through the app our fee is £39, and the app shows you
              receiving £961 before you press send.
            </p>
          </div>
        </div>
      </Section>

      {/* 7 · Staff and money */}
      <Section id="staff-and-money">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHead
              eyebrow="Staff and money"
              title="Your staff see the job. They do not see the money."
              lede="This is the question that decides whether you can put the whole team on it. A new employee starts money-blind by default, and the enforcement is not cosmetic."
            />
            <p className="mt-5 text-[15px] leading-relaxed text-muted">
              An engineer&apos;s account gives them the work assigned to them, the tools they need on
              site and their certificates. Job values, quotes, invoices and payouts are not in that
              account at all. When a money-blind account opens a job, the money columns are never
              fetched from the database in the first place, so the figure does not reach the page,
              the browser or a log file. And the database itself refuses a money change from somebody
              who is only the assignee, whatever the interface in front of it says.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">
              You set it per person, one capability at a time, not by buying a cheaper seat.
            </p>
          </div>
          <ShotFrame
            src="/screenshots/app-dashboard-team-desktop.png"
            label="The team page, setting what one person can see and do"
            ratio="16 / 11"
          />
        </div>
      </Section>

      {/* 8 · The honest gaps. No illustration — softening this section defeats it. */}
      <Section id="gaps">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead
            eyebrow="The honest gaps"
            title="Here is what we do not have yet."
            lede="This is the list we would want if we were the ones switching. If one of these is how your firm runs, do not move yet, and tell us which one it is."
          />
          <div className="space-y-3">
            {GAPS.map((g) => (
              <Accordion key={g.q} q={g.q} a={g.a} />
            ))}
          </div>
        </div>
      </Section>

      {/* 9 · Migration */}
      <Section id="migration">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHead
              eyebrow="Migration"
              title="Here is what actually happens to your data."
              lede="There is no importer, and we are not going to pretend otherwise. What follows is the manual path, and the reason we would point you at it even if we had an import button: moving half-finished jobs between two systems is how details get lost."
            />
            <ol className="mt-8 space-y-5">
              {MIGRATION.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="mt-0.5 shrink-0 text-[13px] font-semibold tabular-nums text-faint">
                    {i + 1}
                  </span>
                  <span>
                    <span className="text-[15px] font-semibold text-ink">{step.title}</span>{" "}
                    <span className="text-[15px] leading-relaxed text-muted">{step.body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-[15px] leading-relaxed text-muted">
              Getting back out is the same promise in reverse. Jobs, customers, quotes, invoices,
              projects and certificates all export to CSV from their own list pages. There is no plan
              to be on and nothing to unlock first. Your data was never hostage to a subscription and
              it is not hostage to us.
            </p>
          </div>
          <ShotFrame
            src="/screenshots/app-dashboard-documents-desktop.png"
            label="The document folder, with folders and tags"
            ratio="16 / 11"
          />
        </div>
      </Section>

      {/* 10 · FAQ */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead eyebrow="FAQ" title="These are the questions firms ask before they move." />
          <div className="space-y-3">
            {FAQS.map((f) => (
              <Accordion key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </Section>

      {/* 11 · Close. Onyx panel, no blue — this is not a money action. */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Try it on one job before you decide anything.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-panel-muted">
            Put your next enquiry through TradePals from start to finish. Quote it, schedule it, do
            it, certify it, invoice it. If it does not fit the way your firm actually works, you have
            lost an afternoon and no money.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-paper px-5 py-3 text-[15px] font-semibold text-ink transition-opacity hover:opacity-90"
            >
              Get started free
            </a>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:bg-panel-line"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-6 text-[13px] text-panel-muted">
            Prices on this page as published by each vendor on {PRICES_CHECKED}.
          </p>
        </Panel>
      </Section>
    </main>
  );
}

/** The one accordion row used by both the gaps list and the FAQ. */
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
  {
    name: "Jobs",
    body: "A record per piece of work, with status, who it is assigned to, labels, notes, and the certificates and documents attached to it.",
  },
  {
    name: "Schedule",
    body: "A calendar of the firm's work. An engineer sees only what is assigned to them. An owner sees everyone, with a filter per engineer.",
  },
  {
    name: "Customers",
    body: "The customer record and the work you have done for them, exportable to CSV whenever you want it.",
  },
  {
    name: "Projects",
    body: "Group a run of jobs under one project, with members, snags and comments.",
  },
  {
    name: "Quotes",
    body: "Build it and send it. Say the materials out loud and they come back as priced lines you can edit.",
  },
  {
    name: "Invoices",
    body: "The amount comes off the job's own quote rather than being retyped. Send it and take the payment. The fee and what you receive are shown before you send.",
  },
  {
    name: "Inbox",
    body: "The enquiry arrives as an email and becomes a job without anybody retyping it.",
  },
  {
    name: "Certificates",
    body: "EIC, EICR, Minor Works, PAT, fire alarm to BS 5839, emergency lighting to BS 5266, EV charger, Solar PV, battery storage, and G98/G99 DNO notification.",
  },
  {
    name: "Field tools",
    body: "Schedule of test results, circuit schedule, RAMS, electrical danger notification, service and callout report, handover pack, and nine electrical calculators.",
  },
  {
    name: "Team",
    body: "Invite staff, set the role, and set what each person can see and do, one capability at a time.",
  },
  {
    name: "Reporting",
    body: "Money in, this month, outstanding, paid jobs, average time to paid, revenue over time and revenue per engineer.",
  },
  {
    name: "Documents",
    body: "One folder for the firm's files, with folders and tags, so the pack is one click away on site.",
  },
];

/** Section 3 — the three capabilities the category framing rests on. */
const NEW_THINGS = [
  {
    title: "You say it, on site, with your gloves on.",
    body: "Press record, describe the job out loud, and the form fills in from what you said. It works on the certificate, on the schedule of test results, on the circuit schedule, on the RAMS pack, on the danger notification, on the callout report, and on a quote's materials. You review what it wrote before anything is saved. Nothing is sent on your behalf.",
  },
  {
    title: "Photograph the board and get the observations back coded.",
    body: "Photograph the consumer unit, the circuit labels and any paper schedule. They are sent together and read together. It comes back with the installation details, a schedule-of-test-results row per way on the board, and observations already carrying a C1, C2, C3 or FI code with a location and a recommendation. You correct what is wrong. It is a first draft, written by something that has read the board, not a blank form.",
  },
  {
    title: "An assistant that does the admin, not one that explains it.",
    body: "Ask it to invoice the Hadley job, reassign tomorrow's callout, chase the unpaid quote, add the customer, mark the job complete. It does about seventy things across the app. Nothing runs on its own: it tells you what it is about to do, you press Confirm, and it works inside the same permissions as the person signed in.",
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
  charged: string;
  sums: [string, string, string];
  emphasis?: boolean;
}[] = [
  {
    name: "Tradify",
    href: "https://www.tradifyhq.com/en-gb/pricing",
    price: "Lite £34, Pro £37, Plus £44 per user per month",
    charged: "Per user, per month. Published. 14-day trial",
    sums: ["£1,332 a year on Pro", "£4,440 a year on Pro", "£11,100 a year on Pro"],
  },
  {
    name: "Powered Now",
    href: "https://www.powerednow.com/pricing",
    price: "Business £28, Professional £32, Premium £40 per user per month. £280, £320, £400 per user per year",
    charged: "Per user, VAT excluded. Published. 14-day trial, no card",
    sums: [
      "£960 a year on Professional",
      "£3,200 a year on Professional",
      "£8,000 a year on Professional",
    ],
  },
  {
    name: "Joblogic",
    href: "https://www.joblogic.com/pricing/",
    price:
      "Standard from £45 per user per month, billed annually. Premium is “Pricing on request”. Enterprise is “Custom pricing”",
    charged: "Per user. One tier published, two not",
    sums: [
      "from £1,620 a year on Standard",
      "from £5,400 a year on Standard",
      "from £13,500 a year on Standard",
    ],
  },
  {
    name: "Commusoft",
    href: "https://www.commusoft.com/en-gb/plans/",
    price: "No price anywhere on the site",
    charged: "Quote only, after a call. The plans are named. None of them carries a figure",
    sums: [
      "You cannot find out without booking a call",
      "You cannot find out without booking a call",
      "You cannot find out without booking a call",
    ],
  },
  {
    name: "TradePals",
    price: "£0",
    charged: "3.9% when a customer pays an invoice through the app. No seats, no minimum, no term",
    sums: ["£0", "£0", "£0"],
    emphasis: true,
  },
];

/** Section 5 — the arithmetic, shown so a reader can check it without a calculator. */
const SUMS = [
  {
    title: "A three-person firm.",
    lines: [
      "Tradify Pro: 3 × £37 = £111 a month, £1,332 a year.",
      "Powered Now Professional, billed annually: 3 × £320 = £960 a year.",
      "Joblogic Standard, from £45 a user: 3 × £45 = £135 a month, £1,620 a year at the published floor.",
      "Commusoft: no published price, and their site says the product is designed for firms of six or more staff.",
      "TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.",
    ],
  },
  {
    title: "A ten-person firm.",
    lines: [
      "Tradify Pro: 10 × £37 = £370 a month, £4,440 a year.",
      "Powered Now Professional, billed annually: 10 × £320 = £3,200 a year.",
      "Joblogic Standard, from £45 a user: 10 × £45 = £450 a month, £5,400 a year at the published floor.",
      "Commusoft: unknown until you book a call.",
      "TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.",
    ],
  },
  {
    title: "A twenty-five-person firm.",
    lines: [
      "Tradify Pro: 25 × £37 = £925 a month, £11,100 a year.",
      "Powered Now Professional, billed annually: 25 × £320 = £8,000 a year.",
      "Joblogic Standard, from £45 a user: 25 × £45 = £1,125 a month, £13,500 a year at the published floor.",
      "Commusoft: unknown until you book a call.",
      "TradePals: £0 a year. 3.9% when a customer pays an invoice through the app.",
    ],
  },
];

/** Section 6 — subscription ÷ 0.039. Recomputed against the published prices above. */
const BREAK_EVEN = [
  "Ten people on Tradify Pro: £4,440 ÷ 0.039 = £113,846 of invoices paid through the app in a year.",
  "Ten people on Joblogic Standard: £5,400 ÷ 0.039 = £138,462, and more if your Joblogic quote is above the published floor.",
  "Ten people on Powered Now Professional: £3,200 ÷ 0.039 = £82,051.",
  "Twenty-five people on Tradify Pro: £11,100 ÷ 0.039 = £284,615.",
];

/** Section 8 — what we do not have. Every "not built" re-tested against the repo. */
const GAPS = [
  {
    q: "Timesheets and time tracking",
    a: "Not built. If payroll runs off hours captured in your software, we cannot do that job today.",
  },
  {
    q: "Job costing",
    a: "We report money in, money outstanding, average time to paid and revenue per engineer. We do not track cost against a job, so there is no profit-per-job figure.",
  },
  {
    q: "Stock control and purchase orders",
    a: "Not built. No van stock, no goods-in, no supplier POs.",
  },
  {
    q: "Parts ordering",
    a: "A preview only. The screen is in the app and labelled coming soon. The ordering behind it is not finished, so do not plan around it.",
  },
  {
    q: "Repeating jobs",
    a: "Not switched on yet. If most of your work is a recurring service contract, wait for us.",
  },
  {
    q: "Accounting",
    a: "Three integrations: Xero, QuickBooks and FreeAgent. If your books are in Sage, we do not connect to it.",
  },
  {
    q: "Certificate breadth",
    a: "A firm that sells a form library will have forms we do not. We name every type we do have, so check the list before you move, and ask us if the one you need is missing.",
  },
  {
    q: "Android",
    a: "The iPhone app is on the App Store. Android is not launched.",
  },
  {
    q: "Importing your old data",
    a: "There is no importer. The next section sets out exactly what to do instead.",
  },
];

/** Section 9 — the manual path, because there is no importer. */
const MIGRATION = [
  {
    title: "Leave the old system running.",
    body: "You are not paying us anything, so running both for a month costs you nothing on this side. Do not cancel anything on day one.",
  },
  {
    title: "Finish the open jobs where they are.",
    body: "A job that is half quoted and half invoiced should end its life in the system it started in.",
  },
  {
    title: "Start every new enquiry here.",
    body: "Within a few weeks the new system holds all the live work and the old one holds history.",
  },
  {
    title: "Bring across the customers you actually work for,",
    body: "not the whole list. Add them as the work comes in, or paste a batch into the assistant and it will create the records for you, each one behind a confirm.",
  },
  {
    title: "Put the files you need on site into the Document folder.",
    body: "Certificates, manuals, compliance packs, anything you want one click away from the van.",
  },
  {
    title: "Keep the old system's export as your archive,",
    body: "and get it into your own hands before you cancel anything.",
  },
];

/** Section 10 — the questions asked before a firm moves. */
const FAQS = [
  {
    q: "Does it cost anything to move?",
    a: "No. There is no set-up fee, no per-seat charge, no minimum headcount and no minimum term. The only charge is 3.9% when a customer pays an invoice through the app. If another firm passed you the job through our network, the referral cut attached to that lead comes out of the same payment.",
  },
  {
    q: "Can I run both systems for a while?",
    a: "Yes, and we would rather you did. Nothing on our side charges by time, so a month of overlap costs you nothing here.",
  },
  {
    q: "What if my customer pays by bank transfer or cash?",
    a: "There is no fee. The 3.9% applies only to invoices paid through the app.",
  },
  {
    q: "Do I pay more as the firm grows?",
    a: "Not for people. Add the whole firm, office and engineers, at no cost. The fee follows invoices your customers pay through the app, not headcount.",
  },
  {
    q: "Is there a contract?",
    a: "No contract and no term. There is nothing to cancel, because there is nothing to pay until a customer pays you.",
  },
  {
    q: "Do the certificates cost extra?",
    a: "No. Certificates, the field tools, the assistant, reporting and the API are in the same account as everything else, included for everyone, no seat fees.",
  },
  {
    q: "We run on spreadsheets and a paper pad. What changes?",
    a: "You stop keeping the same job in four places. The enquiry, the quote, the schedule, the certificate, the invoice and the payment all hang off one job record, so the certificate you issued on site is attached to the job you invoiced. Nothing gets typed twice, and it still exports to CSV whenever you want it back.",
  },
  {
    q: "Will you import my customers and jobs for me?",
    a: "There is no importer. The section above sets out the manual path step by step, and it is honest about what that means: you type or paste the customers you actually work for, and you leave history in the old system.",
  },
  {
    q: "What happens to my data if I leave?",
    a: "It comes with you. Jobs, customers, quotes, invoices, projects and certificates export to CSV from their list pages whenever you want them.",
  },
  {
    q: "Do you have the certificate I need?",
    a: "We name every type we support on the certificates page. If the one you need is not on that list, ask us before you move rather than after.",
  },
];
