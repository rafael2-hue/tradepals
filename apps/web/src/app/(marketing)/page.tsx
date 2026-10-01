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
  title: "TradePals — No more paperwork, thanks to AI",
  description:
    "Photograph the board and your test sheet. TradePals fills in the certificate, and you check each section before it's saved. From £29 a month.",
  openGraph: {
    title: "No more paperwork, thanks to AI.",
    description:
      "Photograph the board and your test sheet. TradePals fills in the certificate, and you check each section before it's saved.",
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
              No more paperwork, thanks to AI.
            </h1>
            <p className="mt-6 max-w-lg text-[18px] leading-relaxed text-muted">
              Photograph the board and your test sheet. TradePals fills in the certificate, and you check each
              section before it&apos;s saved.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PrimaryCta href={APP_SIGNUP_URL}>Get started</PrimaryCta>
              <UtilityCta href={TRY_CAPTURE}>Try Capture</UtilityCta>
            </div>
            <p className="mt-4 text-[13.5px] text-faint">
              From £{PACKAGES.certify.priceGbp} a month + VAT. See it on sample photos first, no account needed.
            </p>
          </div>
          <HeroVisual />
        </div>
      </Section>

      {/* ══ 2 · CAPTURE — the AI feature (Gmail: "Gemini in Gmail") ══════════ */}
      <Section>
        <SectionHead
          align="center"
          title="Meet Capture."
          lede="Capture reads the photos you already take on site and fills in the certificate: every circuit, every reading, in the right box. You check it, complete it, and it's saved on the job."
        />
        <FeatureTabs
          className="mt-14"
          visualSide="left"
          items={[
            {
              title: "Photograph the board, the chart and your notes",
              body: "Take as many photos as you need, straight from your phone. Capture reads them together, so the board, the circuit chart and your test sheet become one certificate.",
              visual: <Shot src="/capture/shots/add.jpg" alt="Capture with three photos added: the board, the circuit chart and the test sheet" />,
            },
            {
              title: "Every reading lands in the right box",
              body: "Devices, ratings, cable sizes, R1+R2, insulation resistance, Zs and RCD times go into the Schedule of Test Results. Supply details and observations too.",
              visual: <Shot src="/capture/shots/circuits.jpg" alt="The Schedule of Test Results filled in from the photos" />,
            },
            {
              title: "Complete it and it's on the job",
              body: "The certificate is saved on the job with your photos kept alongside. Open it to sign and download the PDF.",
              visual: <Shot src="/hero/certificate.png" alt="The finished certificate in the TradePals certificate editor" />,
            },
          ]}
        />
      </Section>

      {/* ══ 3 · TRUST — you stay in control (Gmail: "secure, private, in control") */}
      <Section>
        <SectionHead
          align="center"
          title="Check each section of the paperwork quickly, easily and intuitively."
          lede="Capture does the typing. You stay in charge of what gets signed."
        />
        <FeatureTabs
          className="mt-14"
          visualSide="right"
          items={[
            {
              title: "One part at a time, tick by tick",
              body: "The certificate fills in one part at a time: the installation, the supply, each circuit, the observations. The numbers are big and the checks are marked, so a glance is enough. Tap the tick if it's right and the next part appears. Nothing is saved until every part is ticked.",
              visual: <Shot src="/capture/shots/checking.jpg" alt="A certificate filling in part by part in Capture, with a circuit open beside its tick and pen" />,
            },
            {
              title: "Anything unclear is flagged",
              body: "A smudged reading, two numbers for one test, a size written without units. Capture points them out so they get a second look.",
              visual: <FlagVisual />,
            },
            {
              title: "Fix anything in a tap",
              body: "Tap the pen and that part opens as its boxes. Change the value, tap the tick, carry on. Your photos are there to compare against.",
              visual: <PhoneShot src="/capture/shots/phone-review.jpg" alt="Checking one part of the certificate on a phone" />,
            },
            {
              title: "Your photos aren't used to train our models",
              body: (
                <>
                  They&apos;re read to fill in the certificate and kept with the job if you choose. The{" "}
                  <Link href="/privacy" className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                    privacy policy
                  </Link>{" "}
                  lists exactly who processes what.
                </>
              ),
              visual: <PrivacyVisual />,
            },
          ]}
        />
      </Section>

      {/* ══ 4 · THE REST OF THE JOB (Gmail: "Get more done with Gmail") ═════════ */}
      <Section>
        <SectionHead align="center" title="Get more done with TradePals." />
        <FeatureTabs
          className="mt-14"
          visualSide="left"
          items={[
            {
              title: "Every job in one record",
              body: "The enquiry, the customer, notes, photos, the quote, the certificate and the invoice, all on the job.",
              visual: <Shot src="/hero/job-detail.png" alt="A TradePals job record" />,
            },
            {
              title: "A schedule the whole team can see",
              body: "Book the work, assign it, and everyone knows where they're going next.",
              visual: <Shot src="/features/schedule.png" alt="The TradePals week schedule" />,
            },
            {
              title: "Quotes and invoices from the job",
              body: `Quote by voice or by hand, invoice from the quote, and let the customer pay by card. We take ${FEE} when they do, and nothing on cash or bank transfer.`,
              visual: <Shot src="/hero/invoice.png" alt="The TradePals invoice builder" />,
            },
          ]}
        />
      </Section>

      {/* ══ 5 · ON YOUR PHONE (Gmail: "Gmail is better on the app") ════════════ */}
      <Section>
        <SectionHead align="center" title="Capture works on your phone." />
        <FeatureTabs
          className="mt-14"
          visualSide="right"
          items={[
            {
              title: "Photos straight from the camera",
              body: "Open TradePals in your phone's browser and Capture opens the camera. No extra app for it.",
              visual: <PhoneShot src="/capture/shots/phone-add.jpg" alt="Adding photos to Capture on a phone" />,
            },
            {
              title: "Check it before you leave site",
              body: "One part at a time fits a phone screen and a thumb, so the certificate is done before you pack up.",
              visual: <PhoneShot src="/capture/shots/phone-review.jpg" alt="Checking one part of the certificate on a phone" />,
            },
            {
              title: "The office sees it straight away",
              body: "It's saved to the job on your account, on the web and in the iPhone app.",
              visual: <PhoneShot src="/capture/shots/phone-checked.jpg" alt="Every part ticked, ready to save to the job" />,
            },
          ]}
        />
      </Section>

      {/* ══ 6 · APP BANNER (Gmail: "Bring the best of Gmail to your device") ═══ */}
      <Section rhythm="tight">
        <div className="mx-auto max-w-4xl rounded-2xl bg-well px-6 py-12 text-center">
          <h2 className="text-[clamp(1.5rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-ink">
            Take TradePals to site on your iPhone.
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
              Xero, QuickBooks and FreeAgent connect to your TradePals account.
            </Reason>
            <Reason icon={<ShieldCheck className="h-[18px] w-[18px]" />} title="Built to BS 7671">
              Certificates follow the layout of the official 18th Edition forms, ready to sign and send.
            </Reason>
            <Reason icon={<ListChecks className="h-[18px] w-[18px]" />} title="Every certificate you issue">
              EICR, EIC and Minor Works, plus PAT, fire alarm, emergency lighting, EV charger, solar PV, battery
              storage and DNO notifications.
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
            Capture is part of TradePals.
          </h2>
          <p className="mt-4 text-[17px] font-medium text-ink">Run the whole job from one place, on any device.</p>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">
            TradePals runs the job from the first email to the money in your bank: the enquiry, the quote, the
            schedule, the certificate and the invoice, all on one job record. Certify is £{PACKAGES.certify.priceGbp} a
            month for the paperwork; Business is £{PACKAGES.business.priceGbp} a month for the whole firm.
          </p>
          <Link
            href="/how-it-works"
            className="mt-6 inline-block text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            See how it works
          </Link>
        </div>
      </Section>

      {/* ══ 9 · FAQ + help (Gmail: "Find the answers that you need") ═════════ */}
      <div className="bg-paper">
        <Section>
          <SectionHead align="center" title="Find the answers you need." />
          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <FaqList items={FAQ} />
            <aside>
              <div className="rounded-2xl border border-line bg-paper p-6 lg:mt-11">
                <p className="text-[17px] font-semibold text-ink">Need more help?</p>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">
                  Email us and a person will reply. How every part of the app works is on the support page.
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
          <p className="mt-3 text-[16px] text-muted">Pick a package and try Capture on your next job.</p>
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
    q: "How does Capture read my photos?",
    a: "Your photos are sent to our AI provider, Google Gemini, which reads the board, the circuit chart and your notes together and fills in the certificate. It usually takes 10 to 30 seconds. We don't use your photos to train our own models.",
  },
  {
    q: "What if it reads something wrong?",
    a: "Nothing is saved until you've ticked every part. Anything the AI wasn't sure of, like a smudged reading or two numbers for one test, is flagged on that part, and you can fix any value before you complete it.",
  },
  {
    q: "Which certificates can Capture fill?",
    a: "EICR, EIC and Minor Works, including the full Schedule of Test Results. PAT, fire alarm, emergency lighting, EV charger, solar PV, battery storage and DNO notifications are in the app too, filled by voice or by typing.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Open TradePals in your phone's browser and Capture opens the camera. The certificate is saved to the job on your account, so the office sees it straight away.",
  },
  {
    q: "What does it cost?",
    a: `Two packages, both with Capture. Certify is £${PACKAGES.certify.priceGbp} a month plus VAT: every certificate type (${PACKAGES.certify.certificatesPerMonth} a month) and the site tools, for one electrician. Business is £${PACKAGES.business.priceGbp} a month plus VAT for the whole firm: unlimited certificates, plus jobs, customers, schedule, quotes and invoices. When a customer pays an invoice by card through the app, we take ${FEE}.`,
  },
  {
    q: "What happens to my photos afterwards?",
    a: "If you choose, they're kept with the job next to the certificate, so the evidence is there if anyone asks. You can remove them from the job at any time.",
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
