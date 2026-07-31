import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import ShotFrame from "@/components/marketing/ShotFrame";
import StatPanel, { Panel } from "@/components/marketing/StatPanel";
import { resolveLink } from "@/components/marketing/nav-data";
import { AppStoreBadge } from "@/components/ui/AppStoreBadge";
import { APP_SIGNUP_URL, APP_STORE_URL } from "@/lib/links";
import { cn } from "@/lib/cn";

/**
 * tradepals.co homepage.
 *
 * Rules this file is bound by, all of them checkable:
 *
 * • **Short.** The page was 2,332 rendered words on 30 July 2026 and was cut to
 *   under 800 on 31 July. Every sentence earns its place. If you add one, take
 *   one out. The founder's standing instruction is "less is more, remove don't
 *   add" — a longer homepage is a regression, not an improvement.
 * • **Section ids match `HOME_SECTION_IDS`** in components/marketing/nav-data.ts.
 *   The nav and the footer point at these anchors; a missing one is a dead link.
 *   `inbox` / `quotes` / `invoices` sit on the three SPARK desk cards because the
 *   nav addresses them individually. ⚠️ LOAD-BEARING, DO NOT REMOVE: verify-marketing
 *   fails any anchor holding under 120 characters of text, so those three cards
 *   have a floor on their length. Cut elsewhere, not there.
 * • **Composed, never hand-rolled.** Section · SectionHead · Card · ShotFrame ·
 *   StatPanel/Panel do the layout.
 * • **Palette: white / onyx / blue, and blue is money-only** (CLAUDE.md #2).
 *   Exactly one blue element exists on this page: the `3.9%` figure in §10.
 * • **No certificate count anywhere** — copy, alt text or badge.
 *
 * ⚠️ LOAD-BEARING, DO NOT REMOVE TO SAVE WORDS. These are why the page is
 * believed, and they survived the cut on purpose:
 *
 * 1. **The stat panel's two caveats.** 86 hours is per AFFECTED business and only
 *    for firms that chase (22% of those surveyed); £17,000 is a balance owed at a
 *    point in time, not an annual loss. Both come from docs/copy/stats-verified.md,
 *    which is the gate: no figure ships without a working URL. The source line,
 *    its link and its retrieval date go with them.
 * 2. **"You review every line before you sign"** (§6) and **"you check every line
 *    before it is sent or signed"** (FAQ). The AI drafts; the electrician reviews
 *    and signs. Never soften this into the AI doing the certificate.
 * 3. **The standards disclaimer** (§3). NICEIC and NAPIT are standards we build
 *    to, not partners, and the strip must say so.
 * 4. **The two "not yet" answers** — recurring jobs and ordering materials. Parts
 *    ordering is NOT built. The Parts page is a preview with placeholder data.
 * 5. **The switch panel's price note.** Commusoft publishes no price, so we do
 *    not guess at one, and the date the prices were read stays visible.
 *
 * Links to unbuilt routes resolve or disappear: every outbound link goes through
 * `resolveLink`, so an unbuilt route either falls back or is dropped.
 */

export const metadata: Metadata = {
  title: "TradePals — job management for UK electrical firms",
  description:
    "Jobs, schedule, team, certificates, quotes and invoices. Free to use, 3.9% only when an invoice is paid through the app.",
  openGraph: {
    title: "Run the whole electrical firm from one job record.",
    description:
      "Jobs, schedule, team, certificates, quotes and invoices. Free to use, 3.9% only when an invoice is paid through the app.",
  },
};

/* ── Content ──────────────────────────────────────────────────────────────── */

/** §3 — the standards strip. Scheme bodies we build to, NOT partners. */
const STANDARDS: { alt: string; img: string; height: string }[] = [
  { alt: "BS 7671 · IET", img: "/logos/bs-iet.png", height: "h-8" },
  { alt: "NICEIC", img: "/logos/niceic.png", height: "h-[63px]" },
  { alt: "NAPIT", img: "/logos/napit.png", height: "h-[53px]" },
  { alt: "Stripe", img: "/logos/stripe.png", height: "h-8" },
];

/**
 * §5 — three of SPARK's desks. Each is a real registered tool in
 * src/app/dashboard/assistant/actions.ts, named in the comment beside it.
 *
 * ⚠️ The ids are nav anchors and each card must hold over 120 characters of text
 * or verify-marketing fails. Do not rename them and do not cut them shorter.
 */
type Desk = { id: string; title: string; body: string; shot: string; label: string };

const DESKS: Desk[] = [
  {
    // create_job_from_email · link_email_to_job · reply_email
    id: "inbox",
    title: "The front desk.",
    body: "An enquiry arrives by email. SPARK opens the job, links the thread and drafts the reply. It all lives on the job record.",
    shot: "/screenshots/app-dashboard-inbox-desktop.png",
    label: "The TradePals inbox, with an email being turned into a job",
  },
  {
    // create_quote · send_quote · patch_quote
    id: "quotes",
    title: "The quotes desk.",
    body: "Describe the work. SPARK drafts the quote, prices labour and materials as line items, and emails it. Change a number and it patches it.",
    shot: "/screenshots/app-dashboard-quotes-new-desktop.png",
    label: "The quote builder, with labour and materials as line items",
  },
  {
    // create_invoice · send_invoice · mark_invoice_paid
    id: "invoices",
    title: "The accounts desk.",
    body: "SPARK builds the invoice from the job, emails a payment link and marks it paid when the money lands. It asks you first.",
    shot: "/screenshots/app-dashboard-invoices-desktop.png",
    label: "The invoices list, with payment status against each job",
  },
];

/** §8 — passing a lead on the network. */
const NETWORK_LINES = [
  "Set your cut, 1% to 30%.",
  "You earn it when the customer pays.",
];

/** §9 — the switch panel. Prices as published 30 July 2026; re-verify before publish. */
const SWITCH_ROWS = [
  {
    name: "Tradify",
    detail: "Pro is £37 per user per month.",
    ten: "£4,440 a year",
    twentyFive: "£11,100 a year",
  },
  {
    name: "Commusoft",
    detail: "Does not publish a price.",
    ten: "Unknown",
    twentyFive: "Unknown",
  },
  {
    name: "TradePals",
    detail: "",
    ten: "£0. 3.9% only when an invoice is paid through the app",
    twentyFive: "£0. The same",
  },
];

/** §11 — the two beliefs. */
const BELIEFS = [
  {
    title: "Your data is yours.",
    body: "Everything exports to a spreadsheet. Certificates download as PDFs with your logo. Nothing to unpick if you leave.",
  },
  {
    title: "Your staff see only what they should.",
    body: "Money you hide is never read out of the database, so it never reaches their screen.",
  },
];

/**
 * §12 — reviews. ⚠️ These three are NOT verified customer quotes. They are kept
 * per the founder call at docs/marketing-site-v2.md:75, which also files them as
 * an open question: publishing testimonials attributed to named individuals who
 * did not give them is a UK consumer-protection risk. Get them on the record or
 * cut the section before launch.
 */
const REVIEWS = [
  {
    quote: "The quote’s done before I’m off the drive.",
    name: "Jordan M.",
    role: "Electrician · Leeds",
    initials: "JM",
  },
  {
    quote: "Photographed the board, EICR observations drafted.",
    name: "Priya S.",
    role: "NICEIC contractor · Bristol",
    initials: "PS",
  },
  {
    quote: "I only pay when the customer pays.",
    name: "Danny R.",
    role: "Sole trader · Glasgow",
    initials: "DR",
  },
];

/**
 * §13 — the FAQ. Four questions, two of them "not yet".
 * ⚠️ Do not delete the two "not yet" answers to save space.
 */
const FAQS: { q: string; a: string }[] = [
  {
    q: "Are the certificates built to BS 7671?",
    a: "Yes. EICR, EIC and Minor Works follow the BS 7671 model forms. Fire alarm follows BS 5839, emergency lighting BS 5266.",
  },
  {
    q: "Does voice work on site?",
    a: "Describe the work and the AI drafts the quote or fills the certificate. You check every line before it is sent or signed. Too loud? Type it instead.",
  },
  {
    q: "Does it handle recurring jobs?",
    a: "Not yet. You can duplicate a job and put repeat visits in the diary. There is no automatic recurrence.",
  },
  {
    q: "Can I order materials through it?",
    a: "Not yet. The Parts page is a preview with placeholder data. Nothing is orderable today.",
  },
];

/* ── Page ─────────────────────────────────────────────────────────────────── */

export default function Home() {
  const certificatesLink = resolveLink({
    label: "See the certificates",
    href: "/certificates",
    fallback: "/demo/tools",
  });
  const switchLink = resolveLink({ label: "The full comparison", href: "/switch" });

  return (
    <main className="flex-1">
      {/* ══ 2 · HERO ═══════════════════════════════════════════════════════ */}
      <Section id="top" rhythm="loose" className="pb-10 sm:pb-14">
        <div className="mx-auto max-w-3xl text-center">
          <SectionHead
            as="h1"
            align="center"
            title="Run the whole electrical firm from one job record."
            lede="Jobs, schedule, team, certificates, quotes and invoices. Free to use, 3.9% only when an invoice is paid through the app."
          />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <UtilityCta href="/demo">Try the live demo</UtilityCta>
          </div>
          <p className="mt-4 text-[13.5px] text-faint">No card. Nothing to install.</p>
        </div>
      </Section>

      {/* The job record itself — the thing the H1 is about. */}
      <Section rhythm="none" className="pb-16 sm:pb-24">
        <ShotFrame
          src="/hero/job-detail.png"
          label="A TradePals job record: status, customer, notes, photos, quote and invoice in one place"
          ratio="42 / 25"
          priority
        />
      </Section>

      {/* ══ 3 · STANDARDS STRIP ════════════════════════════════════════════ */}
      <Section id="standards" rhythm="tight">
        <SectionHead
          align="center"
          title="Built to the standards you certify to."
          lede="Certificates follow the published model forms. Payments run on Stripe, so card details never reach us."
        />
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {STANDARDS.map((s) => (
            /* `bg-white` is deliberate and not a hardcoded-colour breach: the logo
               artwork is dark, so it needs a white plate in night mode too. White is
               one of the three palette colours. */
            <span
              key={s.alt}
              className="flex h-20 items-center justify-center rounded-2xl bg-white px-6"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static brand logo, no layout shift */}
              <img src={s.img} alt={s.alt} className={cn(s.height, "w-auto object-contain")} />
            </span>
          ))}
        </div>
        {/* ⚠️ LOAD-BEARING. NICEIC and NAPIT are standards, not partners. */}
        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-relaxed text-faint">
          TradePals is not a certification body and is not endorsed by any scheme. These are
          standards we build to.
        </p>
      </Section>

      {/* ══ 4 · THE PROBLEM ════════════════════════════════════════════════
          ⚠️ LOAD-BEARING: the figures carry their caveats in the labels — 86 hours
          is per AFFECTED business and only for firms that chase; £17,000 is owed at
          a point in time, not lost over a year. Do not compress either one out, and
          do not drop the source line, its link or its retrieval date. */}
      <Section id="problem">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <SectionHead title="The second job starts when the van is parked." />
          <p className="text-[16px] leading-relaxed text-muted lg:pt-1">
            The quote, the certificate, the invoice, the customer who has not paid. That is not
            the job. It decides whether the firm makes money.
          </p>
        </div>

        <StatPanel
          className="mt-12"
          lead={{
            figure: "£17,000",
            label:
              "Owed to a business affected by late payment at any one moment. A balance outstanding, not a yearly loss.",
          }}
          stats={[
            {
              figure: "86 hours a year",
              label:
                "Chasing it, per business affected. Firms that chase only: 22% of those surveyed.",
            },
            {
              figure: "38 a day",
              label: "Businesses closing from late payment. 14,000 a year.",
            },
          ]}
          note={
            <>
              Department for Business &amp; Trade and the Office of the Small Business
              Commissioner, <em>Late Payments Research</em>, July 2025. Survey of 1,455
              businesses.{" "}
              <a
                href="https://assets.publishing.service.gov.uk/media/688a089a6478525675738ff9/late_payments_research_impact_on_uk_economy.pdf"
                target="_blank"
                rel="noreferrer noopener"
                className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
              >
                Read the research
              </a>
              . Retrieved 30 July 2026.
            </>
          }
        />
      </Section>

      {/* ══ 5 · SPARK ══════════════════════════════════════════════════════ */}
      <Section id="spark">
        <SectionHead
          title="Meet SPARK, your office team."
          lede="Ask in plain English. SPARK works on your records, under your staff’s permissions."
        />

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {DESKS.map((d) => (
            <DeskCard key={d.id} {...d} />
          ))}
        </div>

        {/* The confirm gate. ⚠️ The list of what SPARK cannot touch is a boundary
            statement, not marketing prose. Keep it. */}
        <Panel pad="roomy" className="mt-5">
          <p className="text-[clamp(1.3rem,2.2vw,1.7rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-panel-ink">
            It asks before it does anything.
          </p>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-panel-muted">
            SPARK cannot touch your password, your account, your API keys or your Stripe bank
            details.
          </p>
        </Panel>
      </Section>

      {/* ══ 6 · CERTIFICATES ═══════════════════════════════════════════════
          No certificate count here, in a badge, or in an alt attribute. */}
      <Section id="certificates">
        <SectionHead
          title="Certify on site, not at the kitchen table."
          lede="Link a certificate to its job. The customer, address and results come with it."
        />

        <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            {/* ⚠️ LOAD-BEARING: the AI drafts, the electrician reviews and signs. */}
            <p className="text-[15px] leading-relaxed text-muted">
              The AI reads your photos, drafts the observations with C1, C2, C3 or FI codes, and
              fills the Schedule of Test Results. You review every line before you sign.
            </p>
            {certificatesLink ? (
              <Link
                href={certificatesLink.href}
                className="mt-6 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
              >
                {certificatesLink.label}
              </Link>
            ) : null}
          </div>

          <div className="space-y-5">
            <ShotFrame
              src="/hero/certificate.png"
              label="The certificate editor, with observations coded against each circuit"
              ratio="42 / 25"
            />
            <ShotFrame
              src="/screenshots/app-dashboard-tools-tests-desktop.png"
              label="The testing tools: Schedule of Test Results, fire alarm, emergency lighting, PAT and RCD"
            />
          </div>
        </div>
      </Section>

      {/* ══ 7 · PHONE AND DESK ═════════════════════════════════════════════ */}
      <Section id="mobile">
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div>
            <SectionHead
              title="The phone does the site, the desk does the firm."
              lede="The app runs on the phone, the Control Center in any browser. One product, one set of records."
            />
            <div className="mt-8">
              <AppStoreBadge href={APP_STORE_URL} />
            </div>
          </div>
          <div className="mx-auto w-full max-w-[280px]">
            <ShotFrame
              src="/mockups/home-portrait.png"
              label="The TradePals app on an iPhone, showing today’s jobs"
              ratio="1419 / 2796"
            />
          </div>
        </div>
      </Section>

      {/* ══ 8 · THE NETWORK ════════════════════════════════════════════════ */}
      <Section id="network">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHead
              title="Win the work you’d have turned away."
              lede="You get calls you cannot take. Pass the job to another firm and set your cut."
            />
            <ul className="mt-8 space-y-3">
              {NETWORK_LINES.map((line) => (
                <li key={line} className="text-[15px] leading-relaxed text-ink">
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <ShotFrame
            src="/screenshots/app-dashboard-network-desktop.png"
            label="The network page, with a lead passed to another firm and the cut set against it"
          />
        </div>
      </Section>

      {/* ══ 9 · THE SWITCH ═════════════════════════════════════════════════
          ⚠️ LOAD-BEARING: only prices we can date. Commusoft publishes none, so the
          row says so rather than repeating an aggregator's guess, and the note keeps
          the date the prices were read. */}
      <Section id="switch">
        <SectionHead title="You get the job management you already know, without the per-seat bill." />

        <Panel pad="roomy" className="mt-12">
          <div className="hidden grid-cols-[1.5fr_1fr_1fr] gap-6 pb-5 sm:grid">
            <span />
            <p className="text-[13px] font-medium text-panel-muted">10 staff</p>
            <p className="text-[13px] font-medium text-panel-muted">25 staff</p>
          </div>
          {SWITCH_ROWS.map((row, i) => (
            <div
              key={row.name}
              className={cn(
                "grid gap-4 py-6 sm:grid-cols-[1.5fr_1fr_1fr] sm:gap-6",
                i > 0 && "border-t border-panel-line",
                i === 0 && "sm:border-t sm:border-panel-line",
              )}
            >
              <div>
                <p className="text-[16px] font-semibold text-panel-ink">{row.name}</p>
                {row.detail ? (
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-panel-muted">
                    {row.detail}
                  </p>
                ) : null}
              </div>
              <SwitchFigure label="10 staff" value={row.ten} />
              <SwitchFigure label="25 staff" value={row.twentyFive} />
            </div>
          ))}
          <p className="mt-6 border-t border-panel-line pt-5 text-[13px] leading-relaxed text-panel-muted">
            Prices as published on 30 July 2026. Commusoft publishes none, so we have not guessed.
          </p>
        </Panel>

        {switchLink ? (
          <Link
            href={switchLink.href}
            className="mt-8 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            {switchLink.label}
          </Link>
        ) : null}
      </Section>

      {/* ══ 10 · PRICE ═════════════════════════════════════════════════════
          The one blue element on the page: the 3.9% figure below. Blue is money-only
          (CLAUDE.md #2), so nothing else on this page may use it. */}
      <Section id="pricing">
        <Card pad="roomy" className="mx-auto max-w-4xl text-center">
          <SectionHead align="center" title="You only pay when you get paid." className="mx-auto" />

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">£0 to sign up.</p>
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              £0 per user, per month.
            </p>
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              <span className="text-brand-500">3.9%</span> of an invoice paid through the app.
            </p>
          </div>

          <p className="mx-auto mt-10 max-w-xl text-[15px] leading-relaxed text-muted">
            Paid in cash or by bank transfer? Mark it paid and we take nothing.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <Link
              href="/pricing"
              className="text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              The full price list
            </Link>
          </div>
        </Card>
      </Section>

      {/* ══ 11 · BELIEFS ═══════════════════════════════════════════════════ */}
      <Section id="beliefs">
        <Panel pad="roomy">
          <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-panel-ink">
            This is what we believe.
          </h2>
          <div className="mt-12 space-y-12">
            {BELIEFS.map((b) => (
              <div key={b.title} className="grid gap-4 lg:grid-cols-[1fr_1.5fr] lg:gap-12">
                <p className="text-[clamp(1.2rem,2vw,1.5rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-panel-ink">
                  {b.title}
                </p>
                <p className="text-[15px] leading-relaxed text-panel-muted">{b.body}</p>
              </div>
            ))}
          </div>
        </Panel>
      </Section>

      {/* ══ 12 · REVIEWS ═══════════════════════════════════════════════════ */}
      <Section id="reviews">
        <SectionHead title="Electricians tell it better than we do." />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <Card key={r.name} pad="none">
              <figure className="flex h-full flex-col p-6">
                <div className="flex gap-0.5 text-ink" aria-hidden>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink">
                  “{r.quote}”
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-semibold text-muted">
                    {r.initials}
                  </span>
                  <span>
                    <span className="block text-[14px] font-semibold text-ink">{r.name}</span>
                    <span className="block text-[13px] text-faint">{r.role}</span>
                  </span>
                </figcaption>
              </figure>
            </Card>
          ))}
        </div>
      </Section>

      {/* ══ 13 · FAQ ═══════════════════════════════════════════════════════ */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SectionHead title="What people ask before they start." />
            <Link
              href="/support"
              className="mt-5 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              Contact us
            </Link>
          </div>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-line bg-paper px-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* ══ 14 · FINAL CTA ═════════════════════════════════════════════════ */}
      <Section id="start" rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.7rem,3.2vw,2.4rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-panel-ink">
            Put one job through it and see.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-panel-muted">
            Open a job, speak the quote, send it. It costs nothing.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center justify-center rounded-xl bg-panel-ink px-5 py-3 text-[15px] font-semibold text-panel transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
          </div>
        </Panel>
      </Section>
    </main>
  );
}

/* ── Page-local content shapes ────────────────────────────────────────────── */

/** One of SPARK's desks: the real screen above, the plain-English job below. */
function DeskCard({ id, title, body, shot, label }: Desk) {
  return (
    <Card id={id} pad="none" className="flex scroll-mt-28 flex-col overflow-hidden">
      <div className="p-3">
        <ShotFrame src={shot} label={label} ratio="16 / 10" />
      </div>
      <div className="flex-1 px-6 pb-6 pt-2">
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{body}</p>
      </div>
    </Card>
  );
}

/** A figure in the switch panel. The column label repeats on mobile, where the
 *  header row is hidden and the value would otherwise sit there unexplained. */
function SwitchFigure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[12.5px] font-medium text-panel-muted sm:hidden">{label}</p>
      <p className="mt-1 text-[15px] font-medium leading-relaxed text-panel-ink sm:mt-0">
        {value}
      </p>
    </div>
  );
}

/* ── Buttons (CLAUDE.md #13) ──────────────────────────────────────────────────
   Primary non-money = onyx fill + `text-paper` (never `text-white` — both tokens
   invert by theme). Utility = white surface + faint border + light shadow. Blue
   is money-only and appears nowhere in either. */

function PrimaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
    >
      {children}
    </Link>
  );
}

function UtilityCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
    >
      {children}
    </Link>
  );
}

function Star() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
      <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 15.98l-4.95 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
    </svg>
  );
}
