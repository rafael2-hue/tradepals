import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import ShotFrame from "@/components/marketing/ShotFrame";
import RotatingHeadline from "@/components/marketing/RotatingHeadline";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * tradepals.co homepage.
 *
 * ── The shape, and why it is this short ──────────────────────────────────────
 * Cut to one screen of content on 18 August 2026 (founder call: "make it just as
 * simple, same format as the Relay site"). Four blocks, nothing else:
 *
 *   1. the hero — a two-line H1 whose second line slides between four outcomes
 *   2. one screenshot of the thing the H1 is about, the job record
 *   3. the price, in three lines
 *   4. the closing CTA
 *
 * Most of what sat between them already exists on the page that owns it, and was
 * simply dropped from here: the standards strip and the BS 7671 detail live on
 * /certificates, the full price list on /pricing, the incumbent comparison on
 * /switch, SPARK and the phone/desk split on /how-it-works. Check there before
 * you re-add a section to this page.
 *
 * ⚠️ TWO THINGS LEFT THE SITE ENTIRELY, and you should know which:
 *
 * 1. **The late-payment stat panel** (£17,000 owed · 86 hours chasing · 38 a day,
 *    DBT/OSBC *Late Payments Research*, July 2025) is on no other marketing page.
 *    The figures and their caveats survive in docs/copy/stats-verified.md, which
 *    stays the gate: no figure ships without a working URL. If it is reinstated,
 *    it belongs on /switch, and the two caveats go with it — 86 hours is per
 *    AFFECTED business and only for firms that chase (22% of those surveyed), and
 *    £17,000 is a balance owed at a point in time, not a yearly loss.
 * 2. **The three reviews** ("Jordan M.", "Priya S.", "Danny R.") are gone, and
 *    should stay gone until they are real. They were never verified customer
 *    quotes; docs/marketing-site-v2.md:75 filed publishing testimonials
 *    attributed to named individuals who did not give them as a UK
 *    consumer-protection risk. Get them on the record before any come back.
 *
 * ── Rules this file is bound by ──────────────────────────────────────────────
 * • **Adding a section is a regression.** The founder's standing instruction is
 *   "less is more, remove don't add". If you add one, take one out.
 * • **Composed, never hand-rolled.** Section · ShotFrame · RotatingHeadline do
 *   the layout. The two buttons at the bottom of this file are the page's only
 *   local shapes and follow CLAUDE.md #13.
 * • **Palette: white / onyx / blue, and blue is money-only** (#2). Exactly one
 *   blue element exists on this page: the `3.9%` figure in the price block.
 * • **No certificate count anywhere** — copy, alt text or badge.
 * • **No homepage anchors.** The nav used to point at ten `/#section` ids on this
 *   page; with the sections gone those links now go to the real pages instead
 *   (see nav-data.ts). Do not reintroduce an anchor-only destination — the
 *   marketing gate fails any `#fragment` holding under 120 characters.
 *
 * The one claim on this page that carries a caveat is the fee, and it carries it
 * inline: 3.9% applies to invoices **paid through the app**, and cash or bank
 * transfer costs nothing. Keep both halves together wherever the fee appears.
 */

export const metadata: Metadata = {
  title: "TradePals — job management for UK electrical firms",
  description:
    "Leave site with the quote sent, the certificate signed and the invoice out. Free to use, 3.9% only when an invoice is paid through the app.",
  openGraph: {
    title: "Leave site with the paperwork done.",
    description:
      "Jobs, certificates, quotes and invoices, run from one job record. Free to use, 3.9% only when an invoice is paid through the app.",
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
 *    longest that fits; treat it as the ceiling.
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
      <Section id="top" rhythm="loose" className="pb-10 sm:pb-14">
        <div className="mx-auto max-w-3xl text-center">
          <RotatingHeadline lead="Leave site with the" phrases={OUTCOMES} />
          <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
            Jobs, certificates, quotes and invoices, run from one job record. Free to use, 3.9%
            only when an invoice is paid through the app.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <UtilityCta href="/demo">Try the live demo</UtilityCta>
          </div>
          <p className="mt-4 text-[13.5px] text-faint">No card. Nothing to install.</p>
        </div>
      </Section>

      {/* ══ 2 · THE JOB RECORD ═════════════════════════════════════════════
          The one screenshot on the page — the thing the H1 is about. */}
      <Section rhythm="none" className="pb-20 sm:pb-28">
        <ShotFrame
          src="/hero/job-detail.png"
          label="A TradePals job record: status, customer, notes, photos, quote and invoice in one place"
          ratio="42 / 25"
          priority
        />
      </Section>

      {/* ══ 3 · PRICE ══════════════════════════════════════════════════════
          The one blue element on the page is the 3.9% below. Blue is money-only
          (CLAUDE.md #2), so nothing else here may use it. */}
      <Section id="pricing" className="border-t border-line">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
            You only pay when you get paid.
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">£0 to sign up.</p>
            <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              £0 per user, per month.
            </p>
            <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              <span className="text-brand-500">3.9%</span> of an invoice paid through the app.
            </p>
          </div>
          <p className="mx-auto mt-9 max-w-xl text-[15px] leading-relaxed text-muted">
            Paid in cash or by bank transfer? Mark it paid and we take nothing.
          </p>
          <Link
            href="/pricing"
            className="mt-6 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            The full price list
          </Link>
        </div>
      </Section>

      {/* ══ 4 · CLOSE ══════════════════════════════════════════════════════ */}
      <Section id="start" rhythm="loose" className="border-t border-line">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
            Put one job through it and see.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-muted">
            Open a job, speak the quote, send it. It costs nothing.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <UtilityCta href="/how-it-works">See how it works</UtilityCta>
          </div>
        </div>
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
