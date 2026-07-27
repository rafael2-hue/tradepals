import type { Metadata } from "next";
import Link from "next/link";
import {
  FileText,
  ShieldCheck,
  Receipt,
  Truck,
  Sparkles,
  Mic,
  Wallet,
  Check,
} from "@/lib/icons";
import Section from "@/components/marketing/Section";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * tradepals.co landing page — built to the strict 9-section blueprint on the app
 * design system (CLAUDE.md): onyx `text-ink` / `bg-ink`, gray `bg-canvas` bands
 * around white `bg-paper` panels, one tight near-square radius (`rounded-lg`),
 * `shadow-soft`. Blue (`brand-500`) is money-only (#2).
 *
 * Sections: 1 Nav + 9 Footer come from the (marketing) layout (SiteChrome). This
 * file owns 2 Hero (2-col) · 3 Partners (logo row) · 4 Features (2×2 grid) ·
 * 5 Why us (4 cards) · 6 Reviews (3 cards) · 7 FAQ (2-col accordion) · 8 CTA.
 */
export const metadata: Metadata = {
  title: "TradePals — the workflow tool for electricians",
  description:
    "Speak it on site, send it before you leave. TradePals turns a voice note into the quote, the EICR certificate and the invoice. Free to use, 3.9% only when you get paid.",
};

const PARTNERS = ["BS 7671", "NICEIC", "NAPIT", "Stripe", "18th Edition"];

const FEATURES = [
  {
    icon: FileText,
    title: "Quoting",
    blurb: "Speak the job on site and a priced quote lands on the customer, ready to accept online.",
    money: false,
    soon: false,
  },
  {
    icon: ShieldCheck,
    title: "EICR & Certs",
    blurb: "Real BS 7671 certificates — EICR, EIC, Minor Works — drafted from what you say and photograph.",
    money: false,
    soon: false,
  },
  {
    icon: Receipt,
    title: "Invoicing",
    blurb: "Turn the finished job into an invoice and take card payment straight through the app.",
    money: true,
    soon: false,
  },
  {
    icon: Truck,
    title: "Supplier Parts",
    blurb: "Order materials by voice with live wholesaler price comparison, straight to your basket.",
    money: false,
    soon: true,
  },
];

const WHY_US = [
  { icon: Mic, t: "Voice-first", d: "Talk, don’t type. The paperwork writes itself from a note on the tools.", money: false },
  { icon: Wallet, t: "Only pay when paid", d: "Free to run. A flat 3.9% only when an invoice is paid through the app.", money: true },
  { icon: ShieldCheck, t: "Real certificates", d: "18th Edition model forms an inspector will accept, as a signed PDF.", money: false },
  { icon: Sparkles, t: "SPARK, your office", d: "An AI assistant that drafts certs, chases invoices and keeps one record.", money: false },
];

// Placeholder testimonials — swap for real, verified customer quotes before launch.
const REVIEWS = [
  { quote: "The quote’s done before I’m off the drive. It’s completely changed how I run the day.", name: "Jordan M.", role: "Electrician · Leeds" },
  { quote: "Photographed the board and had the EICR observations drafted in seconds. Unreal.", name: "Priya S.", role: "NICEIC contractor · Bristol" },
  { quote: "Free to run and I only pay when the customer pays. A no-brainer for a small firm.", name: "Danny R.", role: "Sole trader · Glasgow" },
];

const FAQS = [
  { q: "How much does TradePals cost?", a: "Nothing to download or run. We take a flat 3.9% only when an invoice is paid through the app — no subscription, no per-seat fees, no setup cost." },
  { q: "Are the certificates properly BS 7671 compliant?", a: "Yes. EICR, EIC, Minor Works and more follow the 18th Edition model forms and output as a signed PDF an inspector will accept." },
  { q: "Does the voice feature work on a noisy site?", a: "Yes. Speak a note the way you would to a mate and the AI drafts the quote, certificate or invoice. You always review it before anything is sent." },
  { q: "Can my whole team use it?", a: "Yes. Roles and permissions for everyone in the firm are included, even on the free plan." },
  { q: "Is my data safe, and is it mine?", a: "Each firm’s data is isolated, card payments run on Stripe, and you can export your data whenever you want. No lock-in." },
  { q: "When is supplier parts ordering coming?", a: "It’s in build. Ordering materials by voice with live wholesaler price comparison is coming soon." },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* ── 2 · HERO (2-column) ──────────────────────────────────── */}
      <Section className="pt-16 sm:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left column */}
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-md border border-line bg-paper py-1.5 pl-2.5 pr-3.5 text-[13px] font-medium text-muted shadow-button">
              <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden />
              Built for UK electricians
            </span>
            <h1 className="mt-6 text-[clamp(2.4rem,5vw,3.6rem)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink">
              The workflow tool for electricians
            </h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
              Speak a voice note on site. TradePals turns it into the quote, the certificate and the
              invoice, so the paperwork is done before you leave the driveway.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
              <SecondaryCta href="#features">See how it works</SecondaryCta>
            </div>
          </div>
          {/* Right column — single UI canvas */}
          <HeroCanvas />
        </div>
      </Section>

      {/* ── 3 · PARTNERS (logo row) ──────────────────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section rhythm="tight">
          <p className="text-center text-[13px] font-medium text-faint">
            Works with the schemes and standards you already use
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {PARTNERS.map((p) => (
              <span key={p} className="text-[15px] font-semibold tracking-tight text-faint/80">
                {p}
              </span>
            ))}
          </div>
        </Section>
      </div>

      {/* ── 4 · FEATURES (2×2 grid) ──────────────────────────────── */}
      <Section id="features">
        <SectionHead eyebrow="Features" title="Everything a job needs, in one place" />
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex flex-col rounded-lg border border-line bg-paper p-7 shadow-soft">
              <div className="flex items-center justify-between">
                <IconTile icon={f.icon} money={f.money} />
                {f.soon ? (
                  <span className="rounded-md bg-canvas px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted ring-1 ring-inset ring-line">
                    Coming soon
                  </span>
                ) : null}
              </div>
              <h3 className="mt-5 text-[19px] font-semibold text-ink">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{f.blurb}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ── 5 · WHY US (4 cards) ─────────────────────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section id="why">
          <SectionHead eyebrow="Why us" title="Built different, on purpose" />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_US.map((w) => (
              <div key={w.t} className="rounded-lg border border-line bg-paper p-6 shadow-soft">
                <IconTile icon={w.icon} money={w.money} />
                <h3 className="mt-4 text-[16px] font-semibold text-ink">{w.t}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{w.d}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* ── 6 · REVIEWS (3 cards) ────────────────────────────────── */}
      <Section id="reviews">
        <SectionHead eyebrow="Reviews" title="Trusted by electricians who bill for their time" />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <figure key={r.name} className="flex flex-col rounded-lg border border-line bg-paper p-6 shadow-soft">
              <div className="flex gap-0.5 text-ink" aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} />
                ))}
              </div>
              <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink">“{r.quote}”</blockquote>
              <figcaption className="mt-5 border-t border-line pt-4">
                <p className="text-[14px] font-semibold text-ink">{r.name}</p>
                <p className="text-[13px] text-faint">{r.role}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      {/* ── 7 · FAQ (2-column: title | accordion) ────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section id="faq">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <p className="text-[13px] font-semibold uppercase tracking-wide text-faint">FAQ</p>
              <h2 className="mt-3 text-[clamp(1.9rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
                Questions, answered
              </h2>
              <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-muted">
                Everything you need to know before you start. Still stuck?{" "}
                <Link href="/support" className="font-medium text-ink underline underline-offset-2">
                  Contact us
                </Link>
                .
              </p>
            </div>
            <div className="rounded-lg border border-line bg-paper px-5 shadow-soft sm:px-7">
              {FAQS.map((f) => (
                <details key={f.q} className="group border-b border-line last:border-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="-mt-1 pb-5 text-[14px] leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>
      </div>

      {/* ── 8 · CTA (rounded container) ──────────────────────────── */}
      <Section className="py-16 sm:py-24">
        <div className="rounded-lg bg-ink px-8 py-16 text-center text-paper shadow-soft sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.025em]">
            Run your whole firm from your pocket.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-paper/70">
            Free to start, nothing to install. Do the paperwork before you leave the driveway.
          </p>
          <div className="mt-8 flex justify-center">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center justify-center rounded-lg bg-paper px-6 py-3 text-[15px] font-semibold text-ink shadow-soft transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
          </div>
        </div>
      </Section>
    </main>
  );
}

/* ── shared bits ──────────────────────────────────────────────── */

function PrimaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-lg bg-ink px-5 py-3 text-[15px] font-semibold text-paper shadow-soft transition-opacity hover:opacity-90"
    >
      {children}
    </Link>
  );
}

function SecondaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-lg border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
    >
      {children}
    </Link>
  );
}

function IconTile({ icon: Icon, money }: { icon: typeof FileText; money?: boolean }) {
  return (
    <span
      className={`flex h-11 w-11 items-center justify-center rounded-lg ${
        money ? "bg-brand-50 text-brand-600" : "bg-canvas text-ink"
      }`}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-[13px] font-semibold uppercase tracking-wide text-faint">{eyebrow}</p>
      <h2 className="mt-3 text-[clamp(1.9rem,3.6vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {sub ? <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );
}

function Star() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
      <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 15.98l-4.95 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
    </svg>
  );
}

/** A stylised app canvas for the hero: a voice note turning into the three core
 *  documents — the product's whole story in one frame. */
function HeroCanvas() {
  const CHIPS = [
    { icon: FileText, label: "Quote" },
    { icon: ShieldCheck, label: "Certificate" },
    { icon: Receipt, label: "Invoice" },
  ];
  return (
    <div className="rounded-lg border border-line bg-canvas p-3 shadow-soft sm:p-4">
      <div className="rounded-lg border border-line bg-paper p-5 shadow-button sm:p-6">
        <div className="flex items-center gap-3 rounded-lg bg-canvas px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-paper">
            <Mic className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1" aria-hidden>
              {[6, 12, 8, 16, 10, 14, 7, 12, 9, 15, 6, 11, 8, 13].map((h, i) => (
                <span key={i} className="w-1 rounded-full bg-faint/50" style={{ height: h }} />
              ))}
            </div>
          </div>
          <span className="text-[12px] font-medium text-faint">0:12</span>
        </div>
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[12px] font-medium text-faint">
          <span className="h-px w-8 bg-line" />
          becomes
          <span className="h-px w-8 bg-line" />
        </div>
        <div className="mt-4 space-y-2">
          {CHIPS.map((c) => (
            <div key={c.label} className="flex items-center gap-3 rounded-lg border border-line bg-paper px-4 py-3 shadow-button">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-canvas text-ink">
                <c.icon className="h-4 w-4" />
              </span>
              <span className="text-[14px] font-medium text-ink">{c.label}</span>
              <Check className="ml-auto h-4 w-4 text-ink" strokeWidth={2.5} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
