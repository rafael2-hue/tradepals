import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import FeatureTabs from "@/components/marketing/FeatureTabs";
import FaqList from "@/components/marketing/FaqList";
import { HeroVisual, FlagVisual, PrivacyVisual, Shot, PhoneShot } from "@/components/marketing/CaptureVisuals";
import { APP_SIGNUP_URL, APP_STORE_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";
import { PACKAGES } from "@/lib/packages";
import { Camera, Toolbox, Calendar, ShieldCheck, FileText, Receipt, Plug, ListChecks } from "@/lib/icons";

/**
 * tradepals.co homepage — built around Capture, on the structure of Gmail's
 * landing page (founder brief, 30 September 2026).
 *
 * ── Why it looks like this ───────────────────────────────────────────────────
 * The founder asked for two things at once: lead with the END RESULT — "No more
 * paperwork, thanks to AI" — and earn trust with how it gets there — "Check each
 * section of the paperwork quickly, easily and intuitively". Capture (photos of
 * the board, chart and test sheet → a filled certificate → checked section by
 * section → saved on the job) is the feature the product is sold on, so the page
 * is Capture first and the rest of TradePals second.
 *
 * Copy (3 October 2026): every heading, lede, tab title and body matches the word
 * count of the matching block on Gmail's page, and follows its pattern ("Gemini in
 * Gmail" → "Capture in TradePals"). Keep the counts when editing.
 *
 * The structure follows Gmail's page, section for section:
 *   hero (words left, product right) → the AI feature (tabs + picture) → trust and
 *   control (tabs + picture) → get more done (tabs + picture) → on your phone (tabs
 *   + picture) → app banner → three reasons → "part of TradePals" → FAQ with a help
 *   card → final call to action.
 * This supersedes the 21 August "hero + live demo embed, two blocks only" page. The
 * live demo still exists (/demo, and /demo/capture is where "Try Capture" goes).
 *
 * ── Rules it keeps ───────────────────────────────────────────────────────────
 * • Palette: white / onyx only here (CLAUDE.md #2; the marketing gate measures
 *   every painted colour). Blue is money-only, so there is none on this page.
 * • Primary buttons are onyx with `text-paper` (#13, WEB-307).
 * • Every claim is true today: Capture fills EICR / EIC / Minor Works; photos go to
 *   Google Gemini and aren't used to train our models (privacy policy); prices come
 *   from lib/packages.ts (two packages since 30 September 2026) plus the
 *   PLATFORM_FEE_PCT card fee on invoices paid through the app. Never "free".
 * • No homepage anchors in the nav (nav-data.ts) — link pages, not fragments.
 * • No testimonials until they're real, no certificate count, no stat panel (the
 *   reasons recorded in git history on this file still stand).
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;
const TRY_CAPTURE = "/demo/capture";

export const metadata: Metadata = {
  title: "TradePals — AI-powered certificates for electricians",
  description: "Quick, simple and easy-to-use certificates, built for electricians, now filled by AI.",
  openGraph: {
    title: "AI-powered certificates for electricians",
    description: "Quick, simple and easy-to-use certificates, built for electricians, now filled by AI.",
  },
};

export default function Home() {
  return (
    <main className="flex-1">
      {/* ══ 1 · HERO — the end result, in one line ═════════════════════════ */}
      <Section rhythm="none" className="pb-16 pt-12 sm:pb-24 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div>
            <h1 className="text-[clamp(2.5rem,5.4vw,4rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-ink">
              AI-powered certificates for electricians
            </h1>
            <p className="mt-6 max-w-lg text-[18px] leading-relaxed text-muted">
              Quick, simple and easy-to-use certificates, built for electricians, now filled by AI.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PrimaryCta href={APP_SIGNUP_URL}>Get started</PrimaryCta>
              <UtilityCta href={TRY_CAPTURE}>Try Capture</UtilityCta>
            </div>
          </div>
          <HeroVisual />
        </div>
      </Section>

      {/* ══ 2 · CAPTURE — the AI feature (Gmail: "Gemini in Gmail") ══════════ */}
      <Section>
        <SectionHead
          align="center"
          title="Capture in TradePals"
          lede="With Capture in TradePals, you get a personal, on-site paperwork assistant that reads your photos, fills in every circuit and reading, and leaves you to check each part before it's finally saved."
        />
        <FeatureTabs
          className="mt-14"
          visualSide="left"
          items={[
            {
              title: "Fill in certificates with the help of AI",
              body: "Photograph the board, the circuit chart and your test sheet. Capture reads them all together and fills in the certificate in seconds.",
              visual: <Shot src="/capture/shots/add.jpg" alt="Capture with three photos added: the board, the circuit chart and the test sheet" />,
            },
            {
              title: "Get every reading in the right box",
              body: "Devices, ratings, cable sizes, R1+R2, insulation resistance, Zs and RCD times land in the Schedule of Test Results, plus the supply details.",
              visual: <Shot src="/capture/shots/circuits.jpg" alt="The Schedule of Test Results filled in from the photos" />,
            },
            {
              title: "Save it straight to the job",
              body: "Once every part is ticked, the certificate is saved on the job with your photos kept alongside, ready to sign and download.",
              visual: <Shot src="/hero/certificate.png" alt="The finished certificate in the TradePals certificate editor" />,
            },
          ]}
        />
      </Section>

      {/* ══ 3 · TRUST — you stay in control (Gmail: "secure, private, in control") */}
      <Section>
        <SectionHead
          align="center"
          title="Paperwork that's accurate, checked and puts you in control"
        />
        <FeatureTabs
          className="mt-14"
          visualSide="right"
          items={[
            {
              title: "We never use your photos to train our AI models",
              body: "Your photos are read only to fill in your certificate. We never use them for training, and you choose what's kept.",
              visual: <PrivacyVisual />,
            },
            {
              title: "Every part is checked by you before it's saved",
              body: "The certificate fills in one part at a time. Tap the tick if it's right and the next part then appears.",
              visual: <Shot src="/capture/shots/checking.jpg" alt="A certificate filling in part by part in Capture, with a circuit open beside its tick and pen" />,
            },
            {
              title: "Unclear readings are flagged for you",
              body: "A smudged digit, two numbers for one test or a size without units is flagged, so it gets a second look.",
              visual: <FlagVisual />,
            },
            {
              title: "Fix any reading on site, in seconds",
              body: "Tap the pen and that part opens as its boxes. Change the value, tap the tick and carry on, photos alongside.",
              visual: <PhoneShot src="/capture/shots/phone-review.jpg" alt="Checking one part of the certificate on a phone" />,
            },
          ]}
        />
      </Section>

      {/* ══ 4 · THE REST OF THE JOB (Gmail: "Get more done with Gmail") ═════════ */}
      <Section>
        <SectionHead align="center" title="Get more done with TradePals" />
        <FeatureTabs
          className="mt-14"
          visualSide="left"
          items={[
            {
              title: "Every job in one record",
              body: "The enquiry, the customer, notes, photos, the quote, the certificate and the invoice, all kept together on one job.",
              visual: <Shot src="/hero/job-detail.png" alt="A TradePals job record" />,
            },
            {
              title: "Schedule the whole team",
              body: "Book the work, assign it to an engineer and everyone knows exactly where they're going next, on any device.",
              visual: <Shot src="/features/schedule.png" alt="The TradePals week schedule" />,
            },
            {
              title: "Quote, invoice, get paid",
              body: `Quote by voice or hand, invoice from the quote and let customers pay by card for a ${FEE} fee.`,
              visual: <Shot src="/hero/invoice.png" alt="The TradePals invoice builder" />,
            },
          ]}
        />
      </Section>

      {/* ══ 5 · ON YOUR PHONE (Gmail: "Gmail is better on the app") ════════════ */}
      <Section>
        <SectionHead align="center" title="Capture is better on your phone" />
        <FeatureTabs
          className="mt-14"
          visualSide="right"
          items={[
            {
              title: "Shoot straight from camera",
              body: "Open TradePals in your phone's browser and Capture opens the camera. Take every photo you need, then continue.",
              visual: <PhoneShot src="/capture/shots/phone-add.jpg" alt="Adding photos to Capture on a phone" />,
            },
            {
              title: "Check it before leaving",
              body: "One part at a time fits a phone screen and thumb, so the certificate's done before you leave.",
              visual: <PhoneShot src="/capture/shots/phone-review.jpg" alt="Checking one part of the certificate on a phone" />,
            },
            {
              title: "Office sees it",
              body: "Everything is saved to the job, so the office sees it at once, online and in the app.",
              visual: <PhoneShot src="/capture/shots/phone-checked.jpg" alt="Every part ticked, ready to save to the job" />,
            },
          ]}
        />
      </Section>

      {/* ══ 6 · APP BANNER (Gmail: "Bring the best of Gmail to your device") ═══ */}
      <Section rhythm="tight">
        <div className="mx-auto max-w-4xl rounded-2xl bg-well px-6 py-12 text-center">
          <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-ink">
            Bring the best of TradePals to every site
          </h2>
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Download TradePals on the App Store"
            className="mt-6 inline-block transition-opacity hover:opacity-90"
          >
            <Image src="/app-store-badge.png" alt="Download on the App Store" width={154} height={52} unoptimized />
          </a>
        </div>
      </Section>

      {/* ══ 7 · THREE REASONS (Gmail: tools / offline / any device) ═══════════ */}
      <div className="bg-paper">
        <Section rhythm="normal">
          <div className="grid gap-10 sm:grid-cols-3">
            <Reason icon={<Plug className="h-[18px] w-[18px]" />} title="Works with your accounts">
              TradePals works with the accounting software you already use, including Xero, QuickBooks and FreeAgent,
              syncing paid invoices across automatically.
            </Reason>
            <Reason icon={<ShieldCheck className="h-[18px] w-[18px]" />} title="Built to BS 7671">
              Certificates follow the layout of the official 18th Edition model forms, ready to sign, send and file
              straight away.
            </Reason>
            <Reason icon={<ListChecks className="h-[18px] w-[18px]" />} title="Every certificate you'll ever issue">
              EICR, EIC, Minor Works, PAT, fire alarm, EV, solar PV.
            </Reason>
          </div>
        </Section>
      </div>

      {/* ══ 8 · PART OF TRADEPALS (Gmail: "part of Google Workspace") ═════════ */}
      <Section>
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex flex-wrap justify-center gap-2.5" aria-hidden>
            {[Camera, Toolbox, Calendar, ShieldCheck, FileText, Receipt].map((Icon, i) => (
              <span key={i} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-paper text-ink shadow-button">
                <Icon className="h-[18px] w-[18px]" />
              </span>
            ))}
          </div>
          <h2 className="mt-6 text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-ink">
            Capture is part of the TradePals app
          </h2>
          <p className="mt-4 text-[17px] font-medium text-ink">Work faster, from any device, at any time, all in one place.</p>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">
            TradePals is a set of job management and paperwork tools that helps sole traders, teams and growing firms
            stay on top of every job. It runs the work from the first enquiry to payment, with jobs, customers, the
            schedule, quotes, certificates and invoices all in one place.
          </p>
          <Link
            href="/how-it-works"
            className="mt-6 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            Learn more
          </Link>
        </div>
      </Section>

      {/* ══ 9 · FAQ + help (Gmail: "Find the answers that you need") ═════════ */}
      <div className="bg-paper">
        <Section>
          <SectionHead align="center" title="Find the answers that you need" />
          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <FaqList items={FAQ} />
            <aside>
              <div className="rounded-2xl border border-line bg-paper p-6 lg:mt-11">
                <p className="text-[17px] font-semibold text-ink">Need more help?</p>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">
                  Browse step-by-step guides made for both new and experienced electricians, or email us.
                </p>
                <Link
                  href="/support"
                  className="mt-5 inline-flex items-center rounded-lg border border-line bg-paper px-4 py-2 text-[14px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
                >
                  Support
                </Link>
              </div>
            </aside>
          </div>
        </Section>
      </div>

      {/* ══ 10 · FINAL CTA (Gmail: "Show the world how it's done.") ═══════════ */}
      <Section rhythm="loose">
        <div className="mx-auto max-w-4xl rounded-2xl bg-well px-6 py-16 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- 48px static asset */}
          <img src="/logo.png" alt="" className="mx-auto h-12 w-12 rounded-xl" />
          <h2 className="mt-6 text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-ink">
            Leave site with the paperwork done.
          </h2>
          <p className="mt-3 text-[16px] text-muted">Get started with certificates that fill themselves.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta href={APP_SIGNUP_URL}>Get started</PrimaryCta>
            <UtilityCta href={TRY_CAPTURE}>Try Capture</UtilityCta>
          </div>
        </div>
      </Section>
    </main>
  );
}

/* ── FAQ — every answer is true today; update it the day any of it changes ──── */

const FAQ = [
  {
    q: "How does TradePals keep my certificate photos secure and private?",
    a: "Your photos are sent to our AI provider, Google Gemini, only to read them and fill in your certificate. We never use them to train our models, and you choose whether they're kept with the job afterwards.",
  },
  {
    q: "What if Capture reads something wrong?",
    a: "Nothing is saved until you've ticked every part. Anything the AI wasn't sure of, like a smudged reading or two numbers for one test, is flagged on that part, and you can fix any value right there.",
  },
  {
    q: "Which certificates can Capture fill in, and which can I type?",
    a: "EICR, EIC and Minor Works, including the full Schedule of Test Results. PAT, fire alarm, emergency lighting, EV charger, solar PV and battery storage certificates are in the app too, filled in by voice or by typing.",
  },
  {
    q: "What if I want to use TradePals for my whole firm?",
    a: `Choose Business at £${PACKAGES.business.priceGbp} a month plus VAT. It covers the whole firm: unlimited certificates, plus jobs, customers, schedule, quotes and invoices. Certify, at £${PACKAGES.certify.priceGbp}, suits one electrician. Customers paying invoices by card carry a ${FEE} fee.`,
  },
];

/* ── Pieces ─────────────────────────────────────────────────────────────────── */

function Reason({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-paper">{icon}</span>
      <p className="mt-4 text-[17px] font-semibold text-ink">{title}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{children}</p>
    </div>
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
