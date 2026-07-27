import type { Metadata } from "next";
import Link from "next/link";
import {
  FileText,
  ShieldCheck,
  Receipt,
  Truck,
  Sparkles,
  Mic,
  ScanLine,
  Wallet,
  Check,
  ArrowRight,
  RefreshCw,
} from "@/lib/icons";
import Section from "@/components/marketing/Section";
import { APP_SIGNUP_URL, APP_LOGIN_URL } from "@/lib/links";

/**
 * The tradepals.co landing page — a 9-section marketing blueprint built on the
 * app's own visual system (CLAUDE.md): onyx `text-ink` / `bg-ink`, the gray
 * `bg-canvas` gutter around white `bg-paper` panels (the single-canvas look),
 * one tight near-square radius (`rounded-lg`), and `shadow-soft`. Blue
 * (`brand-500`) is reserved for money-moving accents only (#2).
 *
 * Sections: 1 Hero · 2 Trust strip · 3 The three core flows (Quoting · EICR
 * certs · Invoicing) · 4 How it works · 5 SPARK (the AI office) · 6 Parts
 * ordering — Coming soon · 7 Pricing · 8 Security & compliance · 9 Closing CTA.
 * The slim top bar + footer come from the (marketing) layout (SiteChrome).
 */
export const metadata: Metadata = {
  title: "TradePals — the workflow tool for electricians",
  description:
    "Speak it on site, send it before you leave. TradePals turns a voice note into the quote, the EICR certificate and the invoice. Free to use, 3.9% only when you get paid.",
};

const CORE_FLOWS = [
  {
    icon: FileText,
    title: "Quoting",
    blurb: "Speak the job on site and a priced quote lands on the customer, ready to accept.",
    points: ["Voice or type", "Your rates and parts", "Accept online"],
    money: false,
  },
  {
    icon: ShieldCheck,
    title: "EICR & certificates",
    blurb: "Real BS 7671 certs — EICR, EIC, Minor Works and more, drafted from what you say and what you photograph.",
    points: ["18th Edition", "Photo → defect codes", "Signed PDF"],
    money: false,
  },
  {
    icon: Receipt,
    title: "Invoicing",
    blurb: "Turn the finished job into an invoice and take card payment through the app.",
    points: ["One tap from the job", "Pay by card", "Chased for you"],
    money: true,
  },
];

const STEPS = [
  { n: "01", icon: Mic, t: "Speak it on site", d: "Hold the mic and describe the job the way you would to a mate." },
  { n: "02", icon: Sparkles, t: "AI drafts the paperwork", d: "The quote, certificate or invoice writes itself from your words and your photos." },
  { n: "03", icon: ArrowRight, t: "Review and send", d: "Glance over it, send it to the customer, and get paid — before you leave the driveway." },
];

const SPARK_DOES = [
  { icon: ScanLine, t: "Reads the board", d: "Photograph a consumer unit and SPARK drafts your C1, C2, C3 and FI observations." },
  { icon: Receipt, t: "Chases the money", d: "Follows up unpaid invoices on its own so you don’t have to be the debt collector." },
  { icon: RefreshCw, t: "Keeps one record", d: "Office and van on the same job, synced in about a second." },
];

const SECURITY = [
  { icon: ShieldCheck, t: "Built to BS 7671", d: "Certificates follow the 18th Edition model forms — the real thing, not a lookalike.", money: false },
  { icon: Wallet, t: "Payments by Stripe", d: "Card payments run on Stripe. We never hold your money or touch card details.", money: true },
  { icon: RefreshCw, t: "Your data stays yours", d: "Each firm’s data is isolated. Export it whenever you want. No lock-in.", money: false },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* ── 1 · Hero ─────────────────────────────────────────────── */}
      <Section className="pt-14 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-md border border-line bg-paper py-1.5 pl-2.5 pr-3.5 text-[13px] font-medium text-muted shadow-button">
              <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden />
              Built for UK electricians
            </span>
            <h1 className="mt-6 text-[clamp(2.4rem,5vw,3.6rem)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink">
              The workflow tool for electricians
            </h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
              Speak a voice note on site. TradePals turns it into the quote, the certificate and
              the invoice, so the paperwork is done before you leave the driveway.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
              <SecondaryCta href="#flows">See how it works</SecondaryCta>
            </div>
            <p className="mt-5 text-[13px] text-faint">Free to download · iPhone and web · No card needed</p>
          </div>
          <HeroCanvas />
        </div>
      </Section>

      {/* ── 2 · Trust strip ──────────────────────────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section rhythm="tight">
          <div className="flex flex-wrap items-center justify-center gap-y-2 text-[13px] font-medium text-muted">
            {["Built to BS 7671 (18th Edition)", "Payments by Stripe", "iPhone and web", "UK-built", "Free to use"].map(
              (item, i) => (
                <span key={item} className="flex items-center">
                  {i > 0 ? (
                    <span className="px-3 text-line" aria-hidden>
                      ·
                    </span>
                  ) : null}
                  {item}
                </span>
              ),
            )}
          </div>
        </Section>
      </div>

      {/* ── 3 · The three core flows ─────────────────────────────── */}
      <Section id="flows">
        <SectionHead
          eyebrow="One job, start to finish"
          title="Quote it. Certify it. Get paid."
          sub="The three things that run an electrical firm, in one place. Each one starts from your voice and ends as a finished, sendable document."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {CORE_FLOWS.map((f) => (
            <div key={f.title} className="flex flex-col rounded-lg border border-line bg-paper p-6 shadow-soft">
              <IconTile icon={f.icon} money={f.money} />
              <h3 className="mt-4 text-[18px] font-semibold text-ink">{f.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{f.blurb}</p>
              <ul className="mt-5 space-y-2 border-t border-line pt-4">
                {f.points.map((p) => (
                  <li key={p} className="flex items-center gap-2 text-[13px] font-medium text-ink">
                    <Check className="h-4 w-4 shrink-0 text-faint" strokeWidth={2} />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* ── 4 · How it works ─────────────────────────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section>
          <SectionHead eyebrow="How it works" title="Speak it. Send it." />
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-lg border border-line bg-paper p-6 shadow-soft">
                <div className="flex items-center justify-between">
                  <IconTile icon={s.icon} />
                  <span className="text-[13px] font-semibold text-faint">{s.n}</span>
                </div>
                <h3 className="mt-4 text-[16px] font-semibold text-ink">{s.t}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.d}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* ── 5 · SPARK — the AI office ────────────────────────────── */}
      <Section id="spark">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="max-w-lg">
            <Eyebrow>Meet SPARK</Eyebrow>
            <h2 className="mt-3 text-[clamp(1.9rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
              The back office that runs itself
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted">
              SPARK is the AI assistant built into every account. It reads your photos, drafts your
              certificates and keeps the money moving — the admin a firm would hire someone to do,
              included from day one.
            </p>
            <div className="mt-7">
              <SecondaryCta href={APP_SIGNUP_URL}>Try SPARK free</SecondaryCta>
            </div>
          </div>
          <div className="space-y-3">
            {SPARK_DOES.map((s) => (
              <div key={s.t} className="flex gap-4 rounded-lg border border-line bg-paper p-5 shadow-soft">
                <IconTile icon={s.icon} />
                <div>
                  <h3 className="text-[15px] font-semibold text-ink">{s.t}</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-muted">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ── 6 · Parts ordering — Coming soon ─────────────────────── */}
      <Section>
        <div className="overflow-hidden rounded-lg bg-ink px-8 py-12 text-paper shadow-soft sm:px-12 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div className="max-w-lg">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-paper/10 px-2.5 py-1 text-[12px] font-semibold uppercase tracking-wide text-paper/80 ring-1 ring-inset ring-paper/15">
                Coming soon
              </span>
              <h2 className="mt-4 text-[clamp(1.8rem,3.2vw,2.4rem)] font-semibold leading-[1.1] tracking-[-0.02em]">
                Order your materials by voice
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-paper/70">
                Say what you need, and TradePals builds the parts list, compares wholesaler prices and
                drops it in your basket — so a van stock-up takes a sentence, not an afternoon.
              </p>
            </div>
            <div className="flex justify-center lg:justify-end">
              <span className="flex h-20 w-20 items-center justify-center rounded-lg bg-paper/10 ring-1 ring-inset ring-paper/15">
                <Truck className="h-9 w-9 text-paper" />
              </span>
            </div>
          </div>
        </div>
      </Section>

      {/* ── 7 · Pricing ──────────────────────────────────────────── */}
      <div className="border-y border-line bg-canvas">
        <Section id="pricing">
          <SectionHead
            eyebrow="Pricing"
            title="Free to use. Pay only when you get paid."
            sub="No subscription, no per-seat fees, no setup cost. Your whole team is included."
          />
          <div className="mx-auto mt-10 max-w-md rounded-lg border border-line bg-paper p-8 text-center shadow-soft">
            <p className="text-[15px] font-medium text-muted">It costs</p>
            <p className="mt-1 text-[clamp(2.6rem,6vw,3.4rem)] font-semibold tracking-[-0.02em] text-ink">£0</p>
            <p className="text-[15px] text-muted">to download and run your whole firm.</p>
            <div className="my-6 h-px bg-line" />
            <p className="text-[15px] leading-relaxed text-ink">
              We take a flat <span className="font-semibold text-brand-600">3.9%</span> only when an
              invoice is paid through the app.
            </p>
            <p className="mt-1 text-[13px] text-faint">Quiet month? You pay nothing.</p>
            <div className="mt-7">
              <PrimaryCta href={APP_SIGNUP_URL} full>
                Get started free
              </PrimaryCta>
            </div>
          </div>
        </Section>
      </div>

      {/* ── 8 · Security & compliance ────────────────────────────── */}
      <Section id="security">
        <SectionHead
          eyebrow="Trust"
          title="Real certificates. Real security."
          sub="The paperwork has to stand up to an inspector, and the money has to be safe. Both are built in."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {SECURITY.map((s) => (
            <div key={s.t} className="rounded-lg border border-line bg-paper p-6 shadow-soft">
              <IconTile icon={s.icon} money={s.money} />
              <h3 className="mt-4 text-[16px] font-semibold text-ink">{s.t}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ── 9 · Closing CTA ──────────────────────────────────────── */}
      <Section className="pb-20 sm:pb-28">
        <div className="rounded-lg border border-line bg-paper px-8 py-14 text-center shadow-soft sm:px-12">
          <h2 className="mx-auto max-w-2xl text-[clamp(2rem,4vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ink">
            Do the paperwork before you leave the driveway.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-muted">
            Join the electricians running the whole firm from their pocket. Free to start, nothing to
            install.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started free</PrimaryCta>
            <SecondaryCta href={APP_LOGIN_URL}>Log in</SecondaryCta>
          </div>
        </div>
      </Section>
    </main>
  );
}

/* ── shared bits ──────────────────────────────────────────────── */

function PrimaryCta({ href, children, full }: { href: string; children: React.ReactNode; full?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center rounded-lg bg-ink px-5 py-3 text-[15px] font-semibold text-paper shadow-soft transition-opacity hover:opacity-90 ${
        full ? "w-full" : ""
      }`}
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

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-semibold uppercase tracking-wide text-faint">{children}</p>;
}

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-[clamp(1.9rem,3.6vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {sub ? <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );
}

/** A stylised app canvas for the hero: the single white panel with a voice note
 *  turning into the three core documents — the product's whole story in one frame. */
function HeroCanvas() {
  const CHIPS = [
    { icon: FileText, label: "Quote" },
    { icon: ShieldCheck, label: "Certificate" },
    { icon: Receipt, label: "Invoice" },
  ];
  return (
    <div className="rounded-lg border border-line bg-canvas p-3 shadow-soft sm:p-4">
      <div className="rounded-lg border border-line bg-paper p-5 shadow-button sm:p-6">
        {/* voice note */}
        <div className="flex items-center gap-3 rounded-lg bg-canvas px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-paper">
            <Mic className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1" aria-hidden>
              {[6, 12, 8, 16, 10, 14, 7, 12, 9, 15, 6, 11].map((h, i) => (
                <span key={i} className="w-1 rounded-full bg-faint/50" style={{ height: h }} />
              ))}
            </div>
          </div>
          <span className="text-[12px] font-medium text-faint">0:12</span>
        </div>
        {/* transformed into */}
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
              <Check className="ml-auto h-4 w-4 text-brand-500" strokeWidth={2.5} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
