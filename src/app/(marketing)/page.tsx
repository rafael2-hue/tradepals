import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import { BorderBeam } from "@/components/ui/border-beam";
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

const PARTNERS = ["BS 7671", "NICEIC", "NAPIT", "Stripe", "18th Edition"];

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
      {/* ── 2 · HERO — dark app-screen showcase ──────────────────── */}
      <Section className="pt-16 sm:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-lg bg-paper py-1.5 pl-2.5 pr-3.5 text-[13px] font-medium text-muted">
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

          {/* Big app screenshot in night mode behind a dark frosted overlay.
              BorderBeam (from the pasted component set) rides the card's border. */}
          <div className="relative overflow-hidden rounded-2xl bg-paper">
            <HeroApp />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/70 via-black/20 to-black/55 backdrop-blur-[3px]" />
            <span className="absolute left-4 top-4 rounded-xl bg-black/45 px-3 py-1.5 text-[12px] font-semibold text-white backdrop-blur-md">
              EICR Approved
            </span>
            <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-xl bg-black/45 px-3 py-1.5 text-[12px] font-semibold text-white backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden /> Invoice sent&nbsp;
              <span className="text-brand-300">£450</span>
            </span>
            <BorderBeam size={260} duration={12} />
          </div>
        </div>
      </Section>

      {/* ── 3 · PARTNERS ─────────────────────────────────────────── */}
      <Section rhythm="tight">
        <p className="text-center text-[13px] font-medium text-faint">
          Works with the schemes and standards you already use
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {PARTNERS.map((p) => (
            <span key={p} className="text-[15px] font-semibold tracking-tight text-faint">
              {p}
            </span>
          ))}
        </div>
      </Section>

      {/* ── 4 · FEATURES — Lunera grid (3 top / 2 bottom) w/ app embeds ── */}
      <Section id="features">
        <SectionHead eyebrow="Features" title="Everything a job needs, in one place" />

        {/* Row 1 — 3 equal columns */}
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <FeatureCard title="Quoting" blurb="Speak the job on site and a priced quote lands on the customer, ready to accept.">
            <AppFrame title="New quote">
              <div className="space-y-2">
                <Field label="Customer" value="Zack Hilford" />
                <Field label="Job" value="Consumer unit swap" />
                <div className="flex items-center justify-between rounded-lg bg-paper px-2.5 py-2">
                  <span className="text-[11px] text-faint">Total</span>
                  <span className="text-[13px] font-semibold text-ink">£1,240</span>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <Pill>Draft</Pill>
                <span className="rounded-lg bg-ink px-3 py-1 text-[11px] font-semibold text-paper">Send</span>
              </div>
            </AppFrame>
          </FeatureCard>

          <FeatureCard title={"EICR & Certs"} blurb="Real BS 7671 certificates, drafted from what you say and photograph.">
            <AppFrame title="EICR · 18th Edition">
              <div className="space-y-1.5">
                <SnippetRow label="Consumer unit"><Pill tone="good">Pass</Pill></SnippetRow>
                <SnippetRow label="Main bonding"><Pill tone="good">Pass</Pill></SnippetRow>
                <SnippetRow label="RCD ≤ 30 ms"><Pill>C3</Pill></SnippetRow>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-faint">Outcome</span>
                <Pill tone="good">Satisfactory</Pill>
              </div>
            </AppFrame>
          </FeatureCard>

          <FeatureCard title={"Invoicing & Payments"} blurb="Turn the finished job into an invoice and take card payment in the app.">
            <AppFrame title="Invoice #1042">
              <div className="space-y-1.5">
                <SnippetRow label="Labour + parts"><span className="text-[12px] text-ink">£450.00</span></SnippetRow>
                <SnippetRow label="Paid by card"><span className="text-[12px] font-semibold text-brand-300">£450</span></SnippetRow>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-faint">•••• 4242</span>
                <Pill tone="good">Paid</Pill>
              </div>
            </AppFrame>
          </FeatureCard>
        </div>

        {/* Row 2 — 2 wide columns */}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <WideFeature
            title="Voice-first workflow"
            blurb="Talk the way you would to a mate. TradePals writes the quote, cert and invoice from your words. Ordering parts by voice is coming soon."
          >
            <AppFrame title="Voice note">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500/15">
                  <span className="h-2 w-2 rounded-full bg-red-400" aria-hidden />
                </span>
                <Waveform className="flex-1" />
                <span className="text-[11px] font-medium text-faint">0:12</span>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted">
                “Consumer unit swap at 15 Albert Street, about two grand, EICR to follow.”
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Pill>Quote</Pill>
                <Pill>Certificate</Pill>
                <Pill>Invoice</Pill>
              </div>
            </AppFrame>
          </WideFeature>

          <WideFeature
            title="SPARK, your AI assistant"
            blurb="The office that runs itself — drafting certs, chasing invoices and keeping one live record for the whole firm."
          >
            <AppFrame title="SPARK">
              <div className="space-y-2">
                <div className="ml-auto max-w-[80%] rounded-xl rounded-br-sm bg-ink px-3 py-1.5 text-[11px] font-medium text-paper">
                  Chase the Hilford invoice
                </div>
                <div className="mr-auto max-w-[88%] rounded-xl rounded-bl-sm bg-paper px-3 py-1.5 text-[11px] leading-relaxed text-ink">
                  Done — reminder sent and marked for follow-up Friday.
                </div>
                <div className="mr-auto flex items-center gap-1 pl-1" aria-hidden>
                  <span className="h-1 w-1 animate-pulse rounded-full bg-faint" />
                  <span className="h-1 w-1 animate-pulse rounded-full bg-faint" />
                  <span className="h-1 w-1 animate-pulse rounded-full bg-faint" />
                </div>
              </div>
            </AppFrame>
          </WideFeature>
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

function SecondaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center rounded-xl bg-paper px-5 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-line/60"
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

function FeatureCard({ title, blurb, children }: { title: string; blurb: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl bg-paper p-5">
      {children}
      <h3 className="mt-5 text-[18px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{blurb}</p>
    </div>
  );
}

function WideFeature({ title, blurb, children }: { title: string; blurb: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-5 rounded-2xl bg-paper p-6 sm:grid-cols-2">
      <div>
        <h3 className="text-[19px] font-semibold text-ink">{title}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{blurb}</p>
      </div>
      {children}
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

/** A nested app "screen" — the recessed darker panel inside a card. */
function AppFrame({ title, className, children }: { title?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("w-full rounded-xl bg-canvas p-3.5", className)}>
      {title ? (
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-faint">{title}</span>
          <span className="flex gap-1" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full bg-ink/15" />
            <span className="h-1.5 w-1.5 rounded-full bg-ink/15" />
            <span className="h-1.5 w-1.5 rounded-full bg-ink/15" />
          </span>
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** A faux labelled input row. */
function Field({ label, value, money }: { label: string; value: string; money?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-medium text-faint">{label}</p>
      <div
        className={cn(
          "mt-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium",
          money ? "bg-brand-500/15 text-brand-300" : "bg-paper text-ink",
        )}
      >
        {value}
      </div>
    </div>
  );
}

/** A label + trailing control row inside an app frame. */
function SnippetRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-paper px-2.5 py-1.5">
      <span className="text-[12px] text-ink">{label}</span>
      {children}
    </div>
  );
}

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

/** The hero's faux night-mode app dashboard (sits behind the frosted overlay). */
function HeroApp() {
  const NAV = ["Inbox", "Schedule", "Jobs", "Certificates", "Money"];
  const JOBS: { name: string; cust: string; status: string; tone: "neutral" | "money" | "good" }[] = [
    { name: "Consumer unit swap", cust: "Zack Hilford", status: "On site", tone: "neutral" },
    { name: "EICR — 3-bed", cust: "Rafael Joao", status: "Paid", tone: "good" },
    { name: "Kitchen rewire", cust: "James Bond", status: "£7,228", tone: "money" },
    { name: "Fire alarm cert", cust: "Priya Shah", status: "Draft", tone: "neutral" },
  ];
  return (
    <div className="p-3.5 sm:p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="h-5 w-5 rounded-md bg-ink" aria-hidden />
        <span className="text-[12px] font-semibold text-ink">TradePals</span>
        <span className="ml-auto h-5 w-5 rounded-full bg-canvas" aria-hidden />
      </div>
      <div className="flex gap-3">
        <div className="hidden w-24 shrink-0 flex-col gap-1 sm:flex">
          {NAV.map((n, i) => (
            <div
              key={n}
              className={cn(
                "rounded-md px-2 py-1.5 text-[10px] font-medium",
                i === 2 ? "bg-canvas text-ink" : "text-muted",
              )}
            >
              {n}
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between px-1 text-[10px] font-medium text-faint">
            <span>Job</span>
            <span>Status</span>
          </div>
          {JOBS.map((j) => (
            <div key={j.name} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-ink">{j.name}</p>
                <p className="truncate text-[9px] text-faint">{j.cust}</p>
              </div>
              <Pill tone={j.tone}>{j.status}</Pill>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
