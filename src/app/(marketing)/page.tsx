import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Section from "@/components/marketing/Section";
import HeroShowcase from "@/components/marketing/HeroShowcase";
import { APP_SIGNUP_URL } from "@/lib/links";
import { cn } from "@/lib/cn";

/**
 * tradepals.co landing page — dark, modern "app showcase" marketing layout.
 *
 * The marketing surface defaults to dark (MarketingShell). Uses the app's own
 * dark tokens: near-black `bg-canvas` page, `bg-paper` (~#181818) cards, no hard
 * borders / rings / shadows — separation is pure background contrast. NO Lucide
 * icons. Every card carries a mini recreation of the real web-app UI (live form
 * fields, status badges, a voice waveform, a SPARK chat) instead of stock icons.
 * Blue (`brand`) is money-only. Layout order preserved: Nav · Hero · Partners ·
 * Features (3-top / 2-bottom) · Why us (4-col) · Reviews · FAQ · CTA · Footer.
 */
export const metadata: Metadata = {
  title: "TradePals — the workflow tool for electricians",
  description:
    "Speak it on site, send it before you leave. TradePals turns a voice note into the quote, the EICR certificate and the invoice. Free to use, 3.9% only when you get paid.",
};

const PARTNERS: { text?: string; img?: string; alt?: string; h?: string }[] = [
  { text: "BS 7671" },
  { img: "/logos/niceic.png", alt: "NICEIC", h: "h-[63px]" },
  { img: "/logos/napit.png", alt: "NAPIT", h: "h-[53px]" },
  { img: "/logos/stripe.png", alt: "Stripe", h: "h-8" },
  { text: "18th Edition" },
];

// The five beyond-the-hero features. Each `shot` labels the in-app screenshot to
// place; set `src` (e.g. "/features/emails.png") once the screenshot is added.
type Feature = { title: string; sub: string; shot: string; src?: string };
const FEATURES_ROW1: Feature[] = [
  {
    title: "Turn emails into jobs",
    sub: "Forward an enquiry and TradePals turns it into a job — linked to the customer and ready to schedule.",
    shot: "Inbox → job",
  },
  {
    title: "Tools that finish the job faster",
    sub: "Calculators, certificates and testing schedules built in — the paperwork done accurately and to standard, in a fraction of the time.",
    shot: "Tools",
  },
  {
    title: "Sub-contract in a tap",
    sub: "Send another contractor a job — paid or not — and they automatically take a set percentage when it settles.",
    shot: "Pass a lead",
  },
];
const FEATURES_ROW2: Feature[] = [
  {
    title: "Know what the team is on today",
    sub: "Live schedule tracking — see which job or project each person is working, and exactly what they need to bring.",
    shot: "Schedule",
  },
  {
    title: "SPARK — just speak it",
    sub: "A list of jobs to sort and send the customer? Don’t type it. Say it to SPARK and it’s handled.",
    shot: "SPARK",
  },
];

const REVIEWS = [
  { quote: "The quote’s done before I’m off the drive. It’s completely changed how I run the day.", name: "Jordan M.", role: "Electrician · Leeds", initials: "JM" },
  { quote: "Photographed the board and had the EICR observations drafted in seconds. Unreal.", name: "Priya S.", role: "NICEIC contractor · Bristol", initials: "PS" },
  { quote: "Free to run and I only pay when the customer pays. A no-brainer for a small firm.", name: "Danny R.", role: "Sole trader · Glasgow", initials: "DR" },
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
      {/* ── 2 · HERO — centered copy + tabbed app screenshot (HeroShowcase) ── */}
      <HeroShowcase />

      {/* ── 3 · PARTNERS ─────────────────────────────────────────── */}
      <Section rhythm="tight">
        <p className="text-center text-[13px] font-medium text-faint">
          Certificates, schemes and payments the trade already trusts
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {PARTNERS.map((p) =>
            p.img ? (
              <span
                key={p.alt}
                className="flex h-20 items-center justify-center rounded-xl bg-white px-5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static brand logo */}
                <img src={p.img} alt={p.alt} className={cn(p.h ?? "h-9", "w-auto object-contain")} />
              </span>
            ) : (
              <span
                key={p.text}
                className="flex h-20 items-center rounded-xl bg-white px-5 text-[15px] font-semibold tracking-tight text-neutral-600"
              >
                {p.text}
              </span>
            ),
          )}
        </div>
      </Section>

      {/* ── 4 · FEATURES — 3-top / 2-bottom, each card holds an in-app screenshot ── */}
      <Section id="features">
        <SectionHead eyebrow="Features" title="Built to run the whole firm" />

        {/* Row 1 — 3 equal columns */}
        <div className="mt-12 grid gap-3 md:grid-cols-3">
          {FEATURES_ROW1.map((f) => (
            <ShotCard key={f.title} {...f} />
          ))}
        </div>

        {/* Row 2 — 2 wide columns */}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {FEATURES_ROW2.map((f) => (
            <ShotCard key={f.title} {...f} wide />
          ))}
        </div>
      </Section>

      {/* ── 5 · WHY US — 4 columns with app snippets ─────────────── */}
      <Section id="why">
        <SectionHead eyebrow="Why us" title="Built different, on purpose" />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <WhyCard title="Voice-first" desc="Talk, don’t type. The paperwork writes itself from a note on the tools.">
            <div className="flex items-center gap-2 rounded-xl bg-canvas p-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-red-400" aria-hidden />
              <Waveform className="flex-1" />
            </div>
          </WhyCard>

          <WhyCard title="Only pay when paid" desc="Free to run. A flat 3.9% only when an invoice is paid through the app.">
            <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
              <span className="text-[13px] font-semibold text-ink">£450</span>
              <Pill tone="good">Paid</Pill>
            </div>
          </WhyCard>

          <WhyCard title="Real certificates" desc="18th Edition model forms an inspector will accept, as a signed PDF.">
            <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
              <span className="text-[12px] font-medium text-ink">EICR · 2026</span>
              <Pill tone="good">Signed PDF</Pill>
            </div>
          </WhyCard>

          <WhyCard title="SPARK, your office" desc="An AI assistant that drafts certs, chases invoices and keeps one record.">
            <div className="rounded-xl bg-canvas p-3">
              <div className="mr-auto w-fit rounded-lg rounded-bl-sm bg-paper px-2.5 py-1 text-[11px] text-ink">On it — follow-up set.</div>
            </div>
          </WhyCard>
        </div>
      </Section>

      {/* ── 6 · REVIEWS ──────────────────────────────────────────── */}
      <Section id="reviews">
        <SectionHead eyebrow="Reviews" title="Trusted by electricians who bill for their time" />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <figure key={r.name} className="flex flex-col rounded-2xl bg-paper p-6">
              <div className="flex gap-0.5 text-ink" aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} />
                ))}
              </div>
              <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink">“{r.quote}”</blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-semibold text-muted">
                  {r.initials}
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{r.name}</p>
                  <p className="text-[13px] text-faint">{r.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      {/* ── 7 · FAQ — 2 columns (title | accordion) ──────────────── */}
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
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-paper px-6">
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

      {/* ── 8 · CTA ──────────────────────────────────────────────── */}
      <Section className="py-16 sm:py-24">
        <div className="rounded-2xl bg-paper px-8 py-14 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4vw,2.8rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
            Run your whole firm from your pocket.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-muted">
            Free to start, nothing to install. Do the paperwork before you leave the driveway.
          </p>
          <div className="mt-8 flex justify-center">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
          </div>
        </div>
      </Section>
    </main>
  );
}

/* ── CTAs + section head ──────────────────────────────────────── */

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

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-[13px] font-semibold uppercase tracking-wide text-faint">{eyebrow}</p>
      <h2 className="mt-3 text-[clamp(1.9rem,3.6vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
        {title}
      </h2>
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

/* ── feature cards ────────────────────────────────────────────── */

/** Feature card: the in-app screenshot IS the card, with the title + subtitle
 *  overlaid at the bottom on a dark gradient mask (so the copy blends over any
 *  screenshot). Drop a real screenshot into /public/features and set `src`; until
 *  then a labelled placeholder holds the frame. `wide` = the 2-up bottom row. */
function ShotCard({ title, sub, shot, src, wide }: Feature & { wide?: boolean }) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl bg-gradient-to-br from-canvas to-line/40",
        wide ? "aspect-[16/10]" : "aspect-[4/5]",
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={`${title} — TradePals`}
          fill
          unoptimized
          sizes="(max-width: 768px) 100vw, 480px"
          className="object-cover object-top"
        />
      ) : (
        <div className="absolute inset-x-0 top-0 flex flex-col items-center gap-1 pt-8 text-faint">
          <span className="text-[12px] font-medium text-muted">{shot}</span>
          <span className="text-[11px]">App screenshot</span>
        </div>
      )}
      {/* Dark gradient mask + overlaid copy */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-6 pb-6 pt-24">
        <h3 className="text-[19px] font-semibold text-white">{title}</h3>
        <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-white/75">{sub}</p>
      </div>
    </div>
  );
}

function WhyCard({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl bg-paper p-5">
      {children}
      <h3 className="mt-4 text-[16px] font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{desc}</p>
    </div>
  );
}

/* ── mini app-UI primitives (the "screenshots") ───────────────── */

/** A small status badge. Money → blue, good → green, else neutral. */
function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "money" | "good" }) {
  const tones = {
    neutral: "bg-ink/10 text-muted",
    money: "bg-brand-500/15 text-brand-300",
    good: "bg-emerald-500/15 text-emerald-400",
  } as const;
  return (
    <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold", tones[tone])}>
      {children}
    </span>
  );
}

/** A voice-note waveform. */
function Waveform({ className }: { className?: string }) {
  const bars = [5, 10, 7, 14, 9, 13, 6, 11, 8, 14, 6, 10, 8, 12, 7, 11, 9, 13, 6, 9, 7, 12];
  return (
    <div className={cn("flex items-center gap-[3px]", className)} aria-hidden>
      {bars.map((h, i) => (
        <span key={i} className="w-[3px] rounded-full bg-ink/30" style={{ height: h }} />
      ))}
    </div>
  );
}

