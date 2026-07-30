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
 * tradepals.co homepage — the 15-section blueprint in docs/marketing-site-v2.md §7,
 * built word-for-word from the fact-checked copy spec in docs/copy/home.md.
 *
 * Rules this file is bound by, all of them checkable:
 *
 * • **No new copy.** Every sentence a visitor reads is in docs/copy/home.md, where it
 *   carries a file:line or a dated URL. Deviations from that spec are listed at the
 *   foot of this comment — there are three, and each one is a correction, not an edit.
 * • **Section ids match `HOME_SECTION_IDS`** in components/marketing/nav-data.ts. The
 *   nav and the footer point at these anchors; a missing one is a dead link, so the
 *   list here and the list there have to stay identical. The three SPARK desk cards
 *   carry `inbox` / `quotes` / `invoices` because the nav addresses them individually.
 * • **Composed, never hand-rolled.** Section · SectionHead · Card · ShotFrame ·
 *   StatPanel/Panel do the layout. The local helpers below are page-specific content
 *   shapes (a desk card, a comparison row), not a second layout system.
 * • **Palette: white / onyx / blue, and blue is money-only** (CLAUDE.md #2). Exactly
 *   one blue element exists on this page: the `3.9%` figure in section 10.
 * • **No certificate count anywhere** — copy, alt text or badge (plan §7a).
 *
 * Deviations from docs/copy/home.md, deliberate:
 *
 * 1. **The problem panel carries three figures, not four.** home.md §4 lists 4.4 staff
 *    days (DBT Business Perceptions Survey) and 76% (ECA BEBS) alongside the two late-
 *    payment figures. Neither is in docs/copy/stats-verified.md, which is the gate
 *    ("if a figure is not in this file with a working URL, it does not go on the site").
 *    So this panel runs the three Tier-1 DBT/OSBC figures that file recommends, with
 *    both of its caveats stated in the copy: the 86 hours is per AFFECTED business and
 *    only for firms that chase, and the £17,000 is a point-in-time balance owed, not an
 *    annual loss.
 * 2. **Links to unbuilt routes resolve or disappear.** Every outbound link on this page
 *    goes through `resolveLink`, so an unbuilt route either falls back or is dropped.
 *    As of 30 July 2026 `/certificates` and `/switch` have SHIPPED and are out of
 *    `UNBUILT_ROUTES`, so both now render as themselves and their fallbacks are dead
 *    weight kept only as a safety net. `/developers` is still unbuilt and has no honest
 *    fallback, so the FAQ link to it is dropped and the sentence stands on its own.
 * 3. **The hero is composed here rather than through `HeroShowcase`.** That component
 *    carries the old H1 and a voice-to-invoice claim the fact-check retired (voice
 *    fills quotes and certificates; the invoice follows the quote), and it is not one
 *    of this task's files. Its tab mechanic is worth restoring — see the note in the
 *    handover.
 */

export const metadata: Metadata = {
  title: "TradePals — job management for UK electrical firms",
  description:
    "Jobs, schedule, team, certificates, quotes and invoices in one place. Speak it on site or type it at the desk. Free to use, 3.9% only when an invoice is paid.",
  openGraph: {
    title: "Run the whole electrical firm from one job record.",
    description:
      "Jobs, schedule, team, certificates, quotes and invoices. Free to use, 3.9% only when an invoice gets paid.",
  },
};

/* ── Content ──────────────────────────────────────────────────────────────────
   Copy lives in data, layout lives in JSX. Every string below is lifted from
   docs/copy/home.md; the section number in each comment is that file's section. */

/** §3 — the standards strip. Scheme bodies we build to, NOT partners. */
const STANDARDS: { alt: string; img: string; height: string }[] = [
  { alt: "BS 7671 · IET", img: "/logos/bs-iet.png", height: "h-8" },
  { alt: "NICEIC", img: "/logos/niceic.png", height: "h-[63px]" },
  { alt: "NAPIT", img: "/logos/napit.png", height: "h-[53px]" },
  { alt: "Stripe", img: "/logos/stripe.png", height: "h-8" },
];

/**
 * §5 — SPARK's five desks. Each one is a real registered tool in
 * src/app/dashboard/assistant/actions.ts:109-188, named in the comment beside it.
 */
type Desk = {
  id?: string;
  title: string;
  body: string;
  shot: string;
  label: string;
};

/** Row 1. `inbox` and `quotes` are nav anchors — do not rename them. */
const DESKS_ROW1: Desk[] = [
  {
    // create_job_from_email :167 · link_email_to_job :166 · reply_email :162
    id: "inbox",
    title: "The front desk.",
    body: "An enquiry arrives by email. SPARK opens a job from that email, links the thread to it and drafts the reply. The conversation lives on the job record from then on, not in one person’s mailbox.",
    shot: "/screenshots/app-dashboard-inbox-desktop.png",
    label: "The TradePals inbox, with an email being turned into a job",
  },
  {
    // create_quote :111 · send_quote :118 · patch_quote :186
    id: "quotes",
    title: "The quotes desk.",
    body: "Describe the work and SPARK drafts the quote, prices the labour and the materials as line items, and emails it to the customer. Change one number later and it patches that quote rather than rebuilding it.",
    shot: "/screenshots/app-dashboard-quotes-new-desktop.png",
    label: "The quote builder, with labour and materials as line items",
  },
  {
    // set_certificate_status :157 · link_cert_to_job :134 · rename_cert_template :158
    title: "The certificates desk.",
    body: "SPARK ties a certificate to the job or the project it belongs to, marks it complete when it is signed off, and keeps your saved templates in order. Filling in and signing the certificate stays with the engineer, on the certificate’s own page.",
    shot: "/screenshots/app-dashboard-certificates-desktop.png",
    label: "The certificates list, linked to jobs",
  },
];

/** Row 2. `invoices` is a nav anchor — do not rename it. */
const DESKS_ROW2: Desk[] = [
  {
    // create_invoice :110 · send_invoice :114 · mark_invoice_paid :115
    id: "invoices",
    title: "The accounts desk.",
    body: "SPARK builds the invoice from the job, emails the customer a payment link, and marks it paid when the money lands. Everything on this desk asks you first.",
    shot: "/screenshots/app-dashboard-invoices-desktop.png",
    label: "The invoices list, with payment status against each job",
  },
  {
    // schedule_job :121 · reassign_job :119 · invite_staff :176 · set_staff_permission :179
    title: "The schedule desk.",
    body: "Book a job into the diary, move it, hand it to a different engineer, change its status, drop a note on it. SPARK also sends staff invitations and sets each person’s permissions.",
    shot: "/screenshots/app-dashboard-schedule-desktop.png",
    label: "The schedule, showing who is on which job today",
  },
];

/** §6 — the three things that happen around a certificate. */
const CERTIFY_ROWS = [
  {
    title: "Photograph the board.",
    body: "Point the camera at the consumer unit, the circuit labels, or the paper certificate you have already written out. The AI reads every photo together, drafts the observations with a C1, C2, C3 or FI code against each one, and fills in a row of the Schedule of Test Results for each way on the board. You review every line before you sign.",
  },
  {
    title: "Or just say it.",
    body: "Press record, describe the inspection the way you would to a colleague, and the fields fill in. The Schedule of Test Results and the circuit schedule take voice too. If the site is too loud or the note runs long, type the same details instead.",
  },
  {
    title: "It stays attached to the job.",
    body: "Link the certificate to its job or its project. Set the next inspection date and it appears on the schedule. Bundle the certificates with the test results and the RAMS into one branded PDF for the client. Export the whole certificate list to a spreadsheet whenever you need it.",
  },
];

/** §7 — the phone / desk split. */
const ON_SITE_LINES = [
  "Free to download on the App Store for iPhone.",
  "The Control Center runs in the browser, including the browser on your phone.",
  "One account, one set of records, no syncing to think about.",
];

/** §8 — passing a lead on the network. */
const NETWORK_LINES = [
  "Pass the job in a couple of taps, from the job record.",
  "Set your cut anywhere from 1% to 30%. It starts at 10%.",
  "You earn it when the customer pays the job, not before.",
];

/** §9 — the switch panel. Prices as published 30 July 2026; re-verify before publish. */
const SWITCH_ROWS = [
  {
    name: "Tradify",
    detail: "Published at £34 Lite, £37 Pro, £44 Plus per user per month",
    ten: "£4,440 a year on Pro",
    twentyFive: "£11,100 a year on Pro",
  },
  {
    name: "Commusoft",
    detail:
      "Does not publish a price. Quote only, after a call, and by their own description aimed at firms of six or more staff",
    ten: "Unknown until you book a call",
    twentyFive: "Unknown until you book a call",
  },
  {
    name: "TradePals",
    detail: "",
    ten: "£0 a year. 3.9% only when an invoice is paid through the app",
    twentyFive: "£0 a year. The same",
  },
];

/** §11 — the three beliefs. */
const BELIEFS = [
  {
    title: "Your data is yours.",
    body: "Jobs, invoices and certificates export to a spreadsheet from the page you are already looking at. Reports export too. Certificates download as PDFs with your name and your logo on them. If you ever leave, there is nothing to unpick and nobody to ask.",
  },
  {
    title: "Your staff see only what they should.",
    body: "When an engineer is not meant to see what a job is worth, the money is not hidden in the interface. It is never read out of the database at all, so the figure never reaches their screen, their browser or our logs. The database itself refuses their writes to money fields. Permissions you can actually trust are worth more than permissions you have to hope about.",
  },
  {
    title: "The price never punishes a quiet month.",
    body: "There is no plan, no tier and no seat count, so a slow January costs you exactly nothing. We would rather grow when you grow than bill you when you do not.",
  },
];

/**
 * §12 — reviews. ⚠️ These three are NOT verified customer quotes. They are kept per
 * the founder call recorded at docs/marketing-site-v2.md:75 and reproduced verbatim
 * from docs/copy/home.md §12, which also files them as an open question: publishing
 * testimonials attributed to named individuals who did not give them is a UK
 * consumer-protection risk. Get them on the record or cut the section before launch.
 */
const REVIEWS = [
  {
    quote:
      "The quote’s done before I’m off the drive. It’s completely changed how I run the day.",
    name: "Jordan M.",
    role: "Electrician · Leeds",
    initials: "JM",
  },
  {
    quote: "Photographed the board and had the EICR observations drafted in seconds. Unreal.",
    name: "Priya S.",
    role: "NICEIC contractor · Bristol",
    initials: "PS",
  },
  {
    quote: "Free to run and I only pay when the customer pays. A no-brainer for a small firm.",
    name: "Danny R.",
    role: "Sole trader · Glasgow",
    initials: "DR",
  },
];

/** §13 — the FAQ, in this order. */
const FAQS: { q: string; a: string; link?: { label: string; href: string } }[] = [
  {
    q: "How much does TradePals cost?",
    a: "Nothing to sign up and nothing per person. We take 3.9% when an invoice is paid through the app. If the customer pays you in cash or by bank transfer, you mark the invoice paid and we take nothing. There is no subscription and no setup fee.",
  },
  {
    q: "Is there a free trial?",
    a: "There is nothing to trial into. The product is free to use and stays free to use. You only meet a cost when an invoice gets paid through the app.",
  },
  {
    q: "Are the certificates built to BS 7671?",
    a: "Yes. The EICR, EIC and Minor Works certificates follow the published BS 7671 model forms, the fire alarm certificate follows BS 5839 and the emergency lighting certificate follows BS 5266. The EV charging certificate also follows the IET Code of Practice, and generation and storage work notifies the DNO under EREC G98 or G99. Each one outputs as a PDF carrying your details, your registration and your logo.",
  },
  {
    q: "Does the voice feature really work on site?",
    a: "Describe the work the way you would to a colleague and the AI drafts the quote or fills the certificate in. You always see the draft and check every line before anything is sent or signed. If the site is too loud or the note runs long, type the same details instead — the same AI reads typed input.",
  },
  {
    q: "Can my whole team use it?",
    a: "Yes, and there are no seat fees. Roles and per-person permissions are included for everyone. You choose what each engineer gets: their assigned jobs only, money hidden, certificates on or off. When money is hidden it is hidden in the database, not just on the screen.",
  },
  {
    q: "Is my data mine, and can I get it out?",
    a: "Each firm’s data is isolated from every other firm’s by row-level security in the database. Jobs, invoices, certificates and reports export to a spreadsheet, and certificates download as PDFs. Card payments run on Stripe, so card details never reach us.",
  },
  {
    q: "Does it handle recurring jobs and maintenance contracts?",
    a: "Not yet. You can put repeat visits in the diary and duplicate a job, but there is no automatic recurrence and we are not going to pretend otherwise. It is on the roadmap.",
  },
  {
    q: "Can I order materials through it?",
    a: "Not yet. Ordering from a wholesaler is on the roadmap, and the Parts page in the app is a preview with placeholder data. Nothing is orderable today.",
  },
  {
    q: "Is there an API?",
    // The trailing sentence used to be "See the developer pages for the detail." with
    // an optional link to /developers. That route is in UNBUILT_ROUTES, so resolveLink
    // dropped the link and left the sentence pointing at nothing. It now names the
    // Developers page INSIDE the app, which is real and reachable
    // (src/app/dashboard/developers/page.tsx). The optional link stays wired, so it
    // lights up on its own the day the marketing route ships.
    a: "Yes. There is a REST API and an MCP endpoint, so your own tools and your own AI assistants can read and write your jobs. You mint and revoke the scoped keys yourself, from the Developers page inside the app.",
    link: { label: "Developers", href: "/developers" },
  },
];

/* ── Page ─────────────────────────────────────────────────────────────────── */

export default function Home() {
  // Unbuilt routes never render raw. Both of these are built now, so both resolve to
  // themselves; the certificates fallback stays wired to the live demo's tools page in
  // case the route is ever pulled again.
  const certificatesLink = resolveLink({
    label: "See what the certificates do",
    href: "/certificates",
    fallback: "/demo/tools",
  });
  const switchLink = resolveLink({
    label: "The full comparison, including Powered Now and spreadsheets",
    href: "/switch",
  });

  return (
    <main className="flex-1">
      {/* ══ 2 · HERO ═══════════════════════════════════════════════════════ */}
      <Section id="top" rhythm="loose" className="pb-10 sm:pb-14">
        <div className="mx-auto max-w-3xl text-center">
          <SectionHead
            as="h1"
            align="center"
            eyebrow="Built for UK electrical contractors"
            title="Run the whole electrical firm from one job record."
            lede="Jobs, schedule, team, certificates, quotes and invoices. Speak it on site or type it at the desk. Free to use, 3.9% only when an invoice gets paid."
          />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <UtilityCta href="/demo">Try the live demo</UtilityCta>
          </div>
          <p className="mt-4 text-[13.5px] text-faint">
            No card, no trial to expire, nothing to install.
          </p>
        </div>
      </Section>

      {/* The job record itself — the thing the H1 is about. 3360×2000, so the
          frame is set to that aspect and nothing gets cropped. */}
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
          lede="The certificates follow the published model forms. Card payments run on Stripe, so card details never reach us."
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
        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-relaxed text-faint">
          TradePals is not a certification body and is not endorsed by any scheme provider.
          Scheme names are shown because the firms that use TradePals work to them.
        </p>
      </Section>

      {/* ══ 4 · THE PROBLEM ════════════════════════════════════════════════
          Figures: docs/copy/stats-verified.md, Tier 1 only. Both caveats from that
          file are written into the labels — 86 hours is per AFFECTED business and
          only for firms that chase; £17,000 is owed at a point in time, not lost
          over a year. Do not compress either one out. */}
      <Section id="problem">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <SectionHead title="The second job starts when the van is parked." />
          <div className="space-y-4 text-[16px] leading-relaxed text-muted lg:pt-1">
            <p>
              You finish at five and start again at seven. The quote you promised, the
              certificate you filled in on paper, Tuesday’s invoice, the customer who still has
              not paid for March. None of that is the job. All of it decides whether the firm
              makes money.
            </p>
            <p>
              Software has not fixed this, it has moved it. A quoting app, a spreadsheet for the
              diary, a folder of PDFs for the certificates, and a monthly bill for each. The same
              job still gets typed in three times.
            </p>
          </div>
        </div>

        <StatPanel
          className="mt-12"
          lead={{
            figure: "£17,000",
            label:
              "Owed in late payments to a business affected by them, at any one moment. It is a balance outstanding, not a yearly loss.",
          }}
          stats={[
            {
              figure: "86 hours a year",
              label:
                "Staff time spent chasing that money, per business affected by late payment. It is the figure for firms that chase — 22% of those surveyed reported doing it at all.",
            },
            {
              figure: "38 a day",
              label:
                "Businesses that close each year because of late payment, at 14,000 a year across the economy.",
            },
          ]}
          note={
            <>
              Department for Business &amp; Trade and the Office of the Small Business
              Commissioner, <em>Late Payments Research</em>, July 2025. Survey of 1,455
              businesses, fieldwork January to February 2025.{" "}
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

        <p className="mt-8 text-[16px] leading-relaxed text-ink">
          TradePals exists to take that second job off you.
        </p>
      </Section>

      {/* ══ 5 · SPARK ══════════════════════════════════════════════════════ */}
      <Section id="spark">
        <SectionHead
          eyebrow="The assistant"
          title="Meet SPARK, your office team."
          lede="SPARK is the assistant built into the Control Center. You ask in plain English and it does the work in the same screens your staff use, on the same records, under the same permissions. Around seventy write actions are registered, from opening a job to sending an invoice to setting what a new engineer is allowed to see."
        />

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {DESKS_ROW1.map((d) => (
            <DeskCard key={d.title} {...d} />
          ))}
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {DESKS_ROW2.map((d) => (
            <DeskCard key={d.title} {...d} />
          ))}
        </div>

        {/* Card 6 — the confirm gate. */}
        <Panel pad="roomy" className="mt-5">
          <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-16">
            <div>
              <p className="text-[clamp(1.3rem,2.2vw,1.7rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-panel-ink">
                It always shows you what it is about to do.
              </p>
              <p className="mt-5 text-[15px] leading-relaxed text-panel-muted">
                Anything that changes your data appears as a card first: the action, the record,
                the exact values. Nothing runs until you press Confirm. SPARK proposes, you
                decide, and the action then goes through the same permission checks and the same
                database rules as if you had clicked the button yourself. It cannot change your
                password, delete your account, mint an API key or touch your Stripe bank details.
                Those stay with you.
              </p>
            </div>
            <ProposalCard />
          </div>
        </Panel>
      </Section>

      {/* ══ 6 · CERTIFICATES ═══════════════════════════════════════════════
          No certificate count here, in a badge, or in an alt attribute (plan §7a).
          We compete on the layer above the form, not on the length of the list. */}
      <Section id="certificates">
        <SectionHead
          eyebrow="Certificates"
          title="Certify on site, not at the kitchen table."
          lede="Most software gives you a form library. A certificate is not a form, it is the end of a job, and it needs the job’s customer, the job’s address and the job’s test results. In TradePals you link the certificate to its job and the customer, the address and the site details come across with it, so you are not typing the same details a third time. When it is signed, it is one action away from the client’s handover pack."
        />

        <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="space-y-8">
              {CERTIFY_ROWS.map((r) => (
                <div key={r.title}>
                  <p className="text-[15px] font-semibold text-ink">{r.title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{r.body}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-[14px] leading-relaxed text-faint">
              EICR, EIC and Minor Works, PAT testing, fire alarm to BS 5839, emergency lighting to
              BS 5266, EV charging, solar PV, battery storage, and G98 / G99 notification to the
              DNO. Plus the Schedule of Test Results, circuit schedules, RAMS, electrical danger
              notifications and the calculators that get you there.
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

          {/* Two shots, because the copy column is tall: the certificate itself, and
              the Schedule of Test Results the second row talks about. */}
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
              eyebrow="On site"
              title="The phone does the site, the desk does the firm."
              lede="The TradePals app is free to download, and the Control Center runs in any browser, on any machine, with nothing to install. The two are the same product over the same data, so what an engineer records on site is on the record you open at the desk a second later."
            />
            <ul className="mt-8 space-y-3">
              {ON_SITE_LINES.map((line) => (
                <li key={line} className="text-[15px] leading-relaxed text-ink">
                  {line}
                </li>
              ))}
            </ul>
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
              eyebrow="The network"
              title="Win the work you’d have turned away."
              lede="You get calls you cannot take. Wrong end of the county, wrong week, wrong trade. Pass that job to another firm on TradePals and set your cut when you pass it. You get paid when their customer pays, and you keep the relationship with the person who rang you."
            />
            <ul className="mt-8 space-y-3">
              {NETWORK_LINES.map((line) => (
                <li key={line} className="text-[15px] leading-relaxed text-ink">
                  {line}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[14px] leading-relaxed text-faint">
              Leads you pass leave your own job list, so the work you handed over never clutters
              the week you are actually running.
            </p>
          </div>
          <ShotFrame
            src="/screenshots/app-dashboard-network-desktop.png"
            label="The network page, with a lead passed to another firm and the cut set against it"
          />
        </div>
      </Section>

      {/* ══ 9 · THE SWITCH ═════════════════════════════════════════════════
          Only prices we can link to and date. Commusoft publishes none, so the row
          says so rather than repeating an aggregator's guess. */}
      <Section id="switch">
        <SectionHead
          eyebrow="Coming from another system"
          title="You get the job management you already know, without the per-seat bill."
          lede="If you already run on Tradify or Commusoft, you are not being asked to work differently. Jobs, a diary, customers, quotes, invoices, staff and reporting all work the way you expect them to. What changes is the three things that generation of software cannot do — an assistant that acts on your records, certificates that draft themselves from a photograph, and a network you can pass work across — and what you pay for the privilege."
        />

        <Panel pad="roomy" className="mt-12">
          <div className="hidden grid-cols-[1.5fr_1fr_1fr] gap-6 pb-5 sm:grid">
            <span />
            <p className="text-[13px] font-medium text-panel-muted">A firm of 10</p>
            <p className="text-[13px] font-medium text-panel-muted">A firm of 25</p>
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
              <SwitchFigure label="A firm of 10" value={row.ten} />
              <SwitchFigure label="A firm of 25" value={row.twentyFive} />
            </div>
          ))}
          <p className="mt-6 border-t border-panel-line pt-5 text-[13px] leading-relaxed text-panel-muted">
            Prices as published on 30 July 2026. Tradify’s pricing is public and linked.
            Commusoft’s is not, so we have not guessed at it.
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
          <SectionHead
            align="center"
            title="You only pay when you get paid."
            lede="TradePals costs nothing to sign up for and nothing per person. Every tool, every certificate and your whole team are included, with no seat fees. When a customer pays an invoice through the app we take 3.9% of that invoice, and you see the fee and your net figure on the invoice before you send it."
            className="mx-auto"
          />

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">£0 to sign up.</p>
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              £0 per user, per month.
            </p>
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              <span className="text-brand-500">3.9%</span> of an invoice paid through the app.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-xl space-y-3 text-[15px] leading-relaxed text-muted">
            <p>
              If the customer pays you in cash or by bank transfer, you mark the invoice paid and
              we take nothing.
            </p>
            <p>
              A quiet month costs you nothing at all. There is no plan to be on and no trial to
              expire.
            </p>
          </div>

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
        <SectionHead eyebrow="Reviews" title="Electricians tell it better than we do." />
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
            <SectionHead
              eyebrow="FAQ"
              title="Here is what people ask before they start."
              lede="Everything worth knowing before you open an account. If your question is not here, ask us."
            />
            <Link
              href="/support"
              className="mt-5 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
            >
              Contact us
            </Link>
          </div>
          <div className="space-y-3">
            {FAQS.map((f) => {
              const link = f.link ? resolveLink(f.link) : null;
              return (
                <details key={f.q} className="group rounded-xl border border-line bg-paper px-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">
                    {f.a}
                    {link ? (
                      <>
                        {" "}
                        <Link
                          href={link.href}
                          className="font-medium text-ink underline underline-offset-2"
                        >
                          {link.label}
                        </Link>
                        .
                      </>
                    ) : null}
                  </p>
                </details>
              );
            })}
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
            Sign up, open a job, speak the quote and send it. That takes about five minutes and
            costs nothing. If it does not save you an evening, you have lost nothing but the five
            minutes.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center justify-center rounded-xl bg-panel-ink px-5 py-3 text-[15px] font-semibold text-panel transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center justify-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:bg-panel-line"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-6 text-[13.5px] text-panel-muted">
            No card. No trial to expire. No subscription, ever.
          </p>
        </Panel>
      </Section>
    </main>
  );
}

/* ── Page-local content shapes ────────────────────────────────────────────────
   These are content components, not layout: each one still sits inside Section /
   Card / Panel. Nothing here re-implements a gutter, a max-width or a rhythm. */

/** One of SPARK's desks: the real screen above, the plain-English job below. */
function DeskCard({ id, title, body, shot, label }: Desk) {
  return (
    <Card
      id={id}
      pad="none"
      className={cn("flex flex-col overflow-hidden", id && "scroll-mt-28")}
    >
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

/**
 * A faithful, inert recreation of the real action-proposal card — the tool label,
 * the argument lines, and the Confirm / Cancel pair (AssistantChat.tsx:334-345).
 * It is decorative: `aria-hidden`, no buttons, nothing to click.
 */
function ProposalCard() {
  return (
    <div
      aria-hidden
      className="mx-auto w-full max-w-sm rounded-xl border border-line bg-paper p-3.5 shadow-soft"
    >
      <p className="text-[12px] font-medium text-ink-700">Send invoice</p>
      <ul className="mt-1.5 space-y-0.5 text-[12px] text-muted">
        <li>Invoice for “Consumer unit change — 14 Bramley Road”</li>
        <li>Mrs Okafor · £1,240.00</li>
        <li>Email a payment link to the customer</li>
      </ul>
      <div className="mt-3 flex gap-2">
        <span className="inline-flex items-center rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-medium text-paper">
          Confirm
        </span>
        <span className="inline-flex items-center rounded-full px-3 py-1.5 text-[12px] text-muted">
          Cancel
        </span>
      </div>
    </div>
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
