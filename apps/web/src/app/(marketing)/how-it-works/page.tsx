import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import ShotFrame from "@/components/marketing/ShotFrame";
import StatPanel, { Panel } from "@/components/marketing/StatPanel";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PACKAGES } from "@/lib/packages";
import { PLATFORM_FEE_PCT } from "@/lib/fees";

/**
 * /how-it-works (docs/copy/how-it-works.md) — one electrical job walked from the
 * first email to the money in the bank.
 *
 * Every claim below is traceable to this repo. The load-bearing ones:
 *  • Gmail connect + one-thread-per-job + the needs-linking queue —
 *    `src/components/dashboard/InboxView.tsx:971`, `src/lib/inbox.ts:13-34`,
 *    `src/app/dashboard/inbox/link-actions.ts:209-229`
 *  • Email → job is the guided JobSetupModal — `InboxView.tsx:683`,
 *    `src/components/dashboard/JobSetupModal.tsx:39-53`
 *  • Saving the official quote sets `work_status: "quoted"` —
 *    `src/app/dashboard/quotes/actions.ts:62-74`
 *  • Money-blind staff: the money columns are not read — `src/lib/jobs.ts`
 *  • Certificate autofill drafts a row per way + C1/C2/C3/FI observations —
 *    `src/app/dashboard/certificates/actions.ts:474-476`
 *  • Invoice amount derived server-side; auto-send on completion is best-effort and
 *    needs a payout-ready bank — `src/app/dashboard/invoices/actions.ts:22-29`,
 *    `:129-147`, `src/app/dashboard/jobs/actions.ts:470-477`
 *  • Fee — `src/lib/fees.ts:11` (imported, not typed out)
 *  • SPARK's write registry, all confirm-gated —
 *    `src/app/dashboard/assistant/actions.ts:107-188`
 *
 * LOAD-BEARING, DO NOT REMOVE — the honest lines on this page, each one a
 * limitation the code actually has: the AI's prices are not a live supplier feed ·
 * the electrician checks and signs the certificate, not the AI · auto-send needs a
 * bank, an amount and an email · cash and transfers are marked paid by hand ·
 * Android is not launched · SPARK never starts on its own.
 *
 * Deliberately absent, because the code does not support them: voice-to-invoice,
 * firm branding on the customer pay page, any certificate count.
 *
 * WEB-4xx copy pass: cut from ~2,000 words to under 550. What went was prose, not
 * caveats — the "two surfaces" and "the record" sections (both restated the hero),
 * the per-step SPARK notes (the SPARK section says it once), the job-stage list and
 * the certificate list. Do not re-inflate it.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;

export const metadata: Metadata = {
  title: "How TradePals works: one job, enquiry to paid",
  description: `One electrical job through TradePals: enquiry, quote, certificate, invoice, paid. Business is £${PACKAGES.business.priceGbp} a month for the whole firm.`,
};

type Step = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  points?: string[];
  shot: { src?: string; label: string; ratio?: string };
};

const STEPS: Step[] = [
  {
    id: "enquiry",
    eyebrow: "Step 1 · Web",
    title: "The enquiry lands in your Inbox and becomes a job.",
    body:
      "Connect your Gmail. Emails group by job. Create job from email fills in the customer and the work.",
    shot: { src: "/features/inbox.png", label: "The Inbox" },
  },
  {
    id: "quote",
    eyebrow: "Step 2 · Web",
    title: "The quote gets built by speaking or by typing.",
    body:
      "Press Record voice, describe the job, then Autofill with AI. Priced labour and material lines come back, editable.",
    points: [
      "Prices are typical UK trade prices for you to adjust, not a live supplier feed.",
    ],
    shot: {
      src: "/screenshots/app-dashboard-quotes-new-desktop.png",
      label: "The quote builder",
    },
  },
  {
    id: "send",
    eyebrow: "Step 3 · Web",
    title: "The quote goes out.",
    body:
      "The customer gets it by email. No portal to register for, no chat to watch.",
    shot: { src: "/hero/job-detail.png", label: "The job record" },
  },
  {
    id: "schedule",
    eyebrow: "Step 4 · Web",
    title: "It goes on the calendar with a name against it.",
    body:
      "Drag the job onto the day, drag its edge for length, click the avatar to assign.",
    points: [
      "Staff see only their own jobs, and no job values. That is enforced on the server.",
    ],
    shot: { src: "/features/schedule.png", label: "The week grid" },
  },
  {
    id: "site",
    eyebrow: "Step 5 · Phone",
    title: "The record fills itself in on site.",
    body:
      "The engineer adds notes and photos from their phone. They land in the office Inbox.",
    shot: { label: "Notes on the phone", ratio: "4 / 5" },
  },
  {
    id: "certificate",
    eyebrow: "Step 6 · Phone and web",
    title: "The certificate gets filled on site.",
    body:
      "Talk through the install, or photograph the board and its labels. AI drafts the header, a row per way, the observations.",
    points: [
      "You check every field, correct what it got wrong, then set it complete. Nothing is issued in your name that you have not read.",
    ],
    shot: { src: "/hero/certificate.png", label: "The certificate editor" },
  },
  {
    id: "invoice",
    eyebrow: "Step 7 · Web",
    title: "The invoice follows the quote.",
    body:
      "Mark the job complete and the invoice sends itself, carrying the quote\u2019s amount. Or send it by hand.",
    points: [
      "Automatic sending needs a connected bank, an amount and a customer email. Without those it stays in your hands.",
      "Xero, QuickBooks and FreeAgent are the accounting connections we have.",
    ],
    shot: { src: "/hero/invoice.png", label: "The invoice builder" },
  },
  {
    id: "payment",
    eyebrow: "Step 8 · Customer",
    title: "The customer pays by card without leaving the page.",
    body: "The pay link opens a plain page with a card field. No account, no password.",
    points: ["Paid in cash or by bank transfer, you mark it paid yourself."],
    shot: { label: "The customer pay page" },
  },
];

export default function HowItWorksPage() {
  return (
    <main className="flex-1">
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <div className="max-w-3xl">
          <SectionHead
            as="h1"
            eyebrow="How it works"
            title="One job, from the first email to the money in your bank."
            lede="Nine steps, in the order the software does them. The office runs on the web, the field runs on the phone."
          />
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            Every step is a screen that exists today.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-faint">
            Business is £{PACKAGES.business.priceGbp} a month plus VAT for the whole firm. iPhone and web today,
            Android is not launched yet.
          </p>
        </div>
        <div className="mt-12">
          <ShotFrame
            src="/screenshots/app-dashboard-jobs-desktop.png"
            label="The Jobs list"
            ratio="16 / 9"
            priority
          />
        </div>
      </Section>

      {/* 2–9 · The eight steps inside the product */}
      {STEPS.map((step, i) => (
        <StepRow key={step.id} step={step} flip={i % 2 === 1} />
      ))}

      {/* 10 · Step 9 — the money */}
      <Section id="money">
        <SectionHead
          eyebrow="Step 9 · Money"
          title={`The money goes to your bank, and we take ${FEE}.`}
          lede="Payments settle into your firm's own bank account. We hold nothing. The fee is on top of your package."
        />
        <div className="mt-10">
          <StatPanel
            lead={{
              figure: FEE,
              label: "taken when an invoice is paid through the app, and only then",
            }}
            stats={[
              { figure: "£0", label: "on cash or bank transfer" },
              { figure: "£0", label: "per extra person on Business" },
            ]}
            note={`Business is £${PACKAGES.business.priceGbp} a month plus VAT for the whole firm. See the pricing page for both packages.`}
          />
        </div>
      </Section>

      {/* 11 · SPARK */}
      <Section id="spark">
        <Panel pad="roomy">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <div>
              <SectionHead
                tone="panel"
                eyebrow="SPARK"
                title="SPARK can do most of that for you, and it always asks first."
                lede="Ask it in plain words."
              />
              <ul className="mt-7 space-y-2.5">
                {SPARK_POINTS.map((p) => (
                  <li key={p} className="flex gap-3 text-[14px] leading-relaxed text-panel-muted">
                    <span
                      aria-hidden
                      className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-panel-muted"
                    />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ShotFrame
              frame="bare"
              src="/screenshots/app-dashboard-assistant-desktop.png"
              label="SPARK waiting on a Confirm"
            />
          </div>
        </Panel>
      </Section>

      {/* 12 · Close */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Run your next job through it and see.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-panel-ink px-5 py-3 text-[15px] font-semibold text-panel transition-opacity hover:opacity-90"
            >
              Get started
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:border-panel-muted"
            >
              Try the live demo
            </Link>
          </div>
        </Panel>
      </Section>
    </main>
  );
}

/**
 * One step: the shot on one side, the copy on the other, alternating down the
 * page. Composed from Section · SectionHead · ShotFrame — no bespoke layout.
 */
function StepRow({ step, flip }: { step: Step; flip: boolean }) {
  return (
    <Section id={step.id}>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={flip ? "lg:order-2" : undefined}>
          <ShotFrame src={step.shot.src} label={step.shot.label} ratio={step.shot.ratio} />
        </div>

        <div className={flip ? "lg:order-1" : undefined}>
          <SectionHead eyebrow={step.eyebrow} title={step.title} lede={step.body} />

          {step.points?.length ? (
            <ul className="mt-6 space-y-2.5">
              {step.points.map((p) => (
                <li key={p} className="flex gap-3 text-[14px] leading-relaxed text-muted">
                  <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-faint" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

const SPARK_POINTS = [
  "It runs as you, with your permissions. It cannot do anything your account cannot.",
  "It never starts on its own, and nothing reads your email unless you turn that on.",
];
