import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import DemoEmbed from "@/components/marketing/DemoEmbed";
import RotatingHeadline from "@/components/marketing/RotatingHeadline";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * tradepals.co homepage — a hero and the running product. That is the whole page.
 *
 * ── What this page is ────────────────────────────────────────────────────────
 * Rebuilt 21 August 2026 on the founder call: "turn it back into the website
 * demo so people can just use the software off the bat." The visitor lands, and
 * the real control centre is right there on sample data — they click a job, open
 * the schedule, look at the tools, without an account. Everything a landing page
 * normally spends its length arguing, the product argues by working.
 *
 * So there is no stat panel, no feature grid, no testimonials, no FAQ, no
 * pricing table, no "about us". The claims still exist on the pages that own
 * them — /how-it-works, /certificates, /pricing, /switch — and the nav and footer
 * are how you get there. **This page stays two blocks.** Adding a third is the
 * regression this rebuild exists to undo.
 *
 * ── Rules it is bound by ─────────────────────────────────────────────────────
 * • **Composed, never hand-rolled.** Section · RotatingHeadline · DemoEmbed do
 *   the layout. The two buttons at the foot of this file are the only local
 *   shapes and follow CLAUDE.md #13 — onyx primary with `text-paper` (never
 *   `text-white`; both tokens invert by theme, WEB-307), white utility.
 * • **Palette: white / onyx / blue, blue is money-only** (#2). There is no blue
 *   on this page at all now — the 3.9% figure that used to carry it went with
 *   the price block, and the fee line below is plain text.
 * • **Theme-aware tokens only** (#14). The embedded demo flips with the page:
 *   the footer toggle writes `marketing-theme`, and the iframe's `DemoTheme`
 *   picks the storage event up.
 * • **No homepage anchors.** Nothing here is long enough to be a link target,
 *   and the marketing gate fails any `#fragment` holding under 120 characters.
 *   Link the page, not a fragment of it.
 * • **No certificate count anywhere** — copy, alt text or badge.
 *
 * ── Two things that are off the site entirely, not just off this page ────────
 * 1. **The late-payment stat panel** (£17,000 owed · 86 hours chasing · 38 a day,
 *    DBT/OSBC *Late Payments Research*, July 2025). Figures and caveats stay
 *    gated in docs/copy/stats-verified.md. If reinstated it belongs on /switch,
 *    and both caveats go with it: 86 hours is per AFFECTED business and only for
 *    firms that chase (22% of those surveyed), and £17,000 is a balance owed at a
 *    point in time, not a yearly loss.
 * 2. **The three reviews** ("Jordan M.", "Priya S.", "Danny R."), which were
 *    never verified customer quotes. docs/marketing-site-v2.md:75 files
 *    publishing testimonials attributed to named individuals who did not give
 *    them as a UK consumer-protection risk. They stay out until they are real.
 */

export const metadata: Metadata = {
  title: "TradePals — job management for UK electrical firms",
  description:
    "Use the whole thing right now, no account needed. Jobs, schedule, certificates, quotes and invoices. Free to use, 3.9% only when an invoice is paid through the app.",
  openGraph: {
    title: "Try it before you sign up. The real thing, right on the page.",
    description:
      "Jobs, schedule, certificates, quotes and invoices, run from one job record. Free to use, 3.9% only when an invoice is paid through the app.",
  },
};

/**
 * The phrases that slide through the H1. Each one is a RESULT — what is true
 * after the job, not a feature of the software.
 *
 * ⚠️ Two constraints, both real:
 * 1. **Each must be true today.** "invoice sent." is deliberate — we cannot
 *    promise the customer has *paid* by the time you leave site.
 * 2. **Each must fit one line at 390px**, the narrowest width the marketing gate
 *    measures. The rotator clips to a single line box, so a phrase long enough
 *    to wrap is a phrase half of which disappears. "certificate signed." is the
 *    longest that fits (264px of 342px available); treat it as the ceiling.
 */
const OUTCOMES = [
  "quote sent.",
  "certificate signed.",
  "invoice sent.",
  "paperwork done.",
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* ══ 1 · HERO ═══════════════════════════════════════════════════════ */}
      <Section id="top" className="pb-8 sm:pb-10">
        <div className="mx-auto max-w-3xl text-center">
          <RotatingHeadline lead="Leave site with the" phrases={OUTCOMES} />
          <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
            Jobs, schedule, certificates, quotes and invoices, run from one job record. Free to
            use, 3.9% only when an invoice is paid through the app.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <UtilityCta href="/how-it-works">See how it works</UtilityCta>
          </div>
        </div>
      </Section>

      {/* ══ 2 · THE PRODUCT, RUNNING ═══════════════════════════════════════
          Not a screenshot. The real control centre on sample data — see
          DemoEmbed for why it is interactive on desktop and a link on mobile. */}
      <Section rhythm="none" width="wide" className="pb-20 sm:pb-28">
        <DemoEmbed />
        <p className="mt-4 text-center text-[13.5px] text-faint">
          {/* Reads correctly on both surfaces: below lg the frame is a screenshot,
              so "click around" would have been a lie there. */}
          The real app on sample data. Nothing you do here is saved.{" "}
          <Link
            href="/demo"
            className="font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink"
          >
            Open it full screen
          </Link>
        </p>
      </Section>
    </main>
  );
}

/* ── Buttons (CLAUDE.md #13) ──────────────────────────────────────────────────
   Primary non-money = onyx fill + `text-paper` (never `text-white` — both tokens
   invert by theme). Utility = white surface + faint border + light shadow. Blue
   is money-only and appears in neither. */

function PrimaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-lg bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
    >
      {children}
    </Link>
  );
}

function UtilityCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-lg border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
    >
      {children}
    </Link>
  );
}
