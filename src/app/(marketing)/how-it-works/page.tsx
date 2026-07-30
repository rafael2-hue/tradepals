import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card from "@/components/marketing/Card";
import ShotFrame from "@/components/marketing/ShotFrame";
import StatPanel, { Panel } from "@/components/marketing/StatPanel";
import { APP_SIGNUP_URL } from "@/lib/links";
import { PLATFORM_FEE_PCT } from "@/lib/fees";

/**
 * /how-it-works (docs/copy/how-it-works.md) — one electrical job walked from the
 * first email to the money in the bank, with each step tied to the surface that
 * actually does it.
 *
 * Every claim below is traceable to this repo. The load-bearing ones:
 *  • Gmail connect + one-thread-per-job + the needs-linking queue —
 *    `src/components/dashboard/InboxView.tsx:971`, `src/lib/inbox.ts:13-34`,
 *    `src/app/dashboard/inbox/link-actions.ts:209-229`
 *  • Email → job is the guided JobSetupModal — `InboxView.tsx:683`,
 *    `src/components/dashboard/JobSetupModal.tsx:39-53`
 *  • Saving the official quote sets `work_status: "quoted"` and appends the
 *    "Official quote saved" timeline event — `src/app/dashboard/quotes/actions.ts:62-74`
 *  • Eleven settable job stages — `src/lib/jobs-types.ts:24-35`
 *  • Certificate autofill drafts a row per way + C1/C2/C3/FI observations —
 *    `src/app/dashboard/certificates/actions.ts:474-476`
 *  • Invoice amount derived server-side; auto-send on completion is best-effort and
 *    needs a payout-ready bank — `src/app/dashboard/invoices/actions.ts:22-29`,
 *    `:129-147`, `src/app/dashboard/jobs/actions.ts:470-477`
 *  • Fee — `src/lib/fees.ts:11` (imported, not typed out)
 *  • SPARK's write registry, ~70 tools, all confirm-gated —
 *    `src/app/dashboard/assistant/actions.ts:107-188`
 *
 * Deliberately absent, because the code does not support them: voice-to-invoice,
 * the phone's rebuilt four-tab IA, firm branding on the customer pay page, a
 * per-note timestamp for notes written on the phone, any certificate count.
 */

const FEE = `${PLATFORM_FEE_PCT.toFixed(1)}%`;

export const metadata: Metadata = {
  title: "How TradePals works: one job, enquiry to paid",
  description:
    `See one electrical job move through TradePals: enquiry in the Inbox, quote, schedule, certificate, invoice, card payment, money in your bank. Free to use, ${FEE} only when an invoice is paid through the app.`,
};

type Shot = {
  src?: string;
  label: string;
  hint?: string;
  ratio?: string;
};

type Step = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  points?: string[];
  /** What SPARK can do at this step. Every one is a tool in ACTION_TOOLS. */
  spark?: string;
  /** Where a human has to press Confirm before anything happens. */
  confirm?: string;
  caption?: string;
  shot: Shot;
};

const STEPS: Step[] = [
  {
    id: "enquiry",
    eyebrow: "Step 1 · Web",
    title: "The enquiry lands in your Inbox.",
    body:
      "Connect the Gmail account the work comes into. TradePals reads that mailbox live and groups everything by job, so a customer's emails and your team's site notes sit in one thread instead of two systems. If the sender is already a customer with one open job, the email attaches to that job on its own. If it could be two jobs, or none, it drops into a needs-linking queue so nothing quietly disappears.",
    caption: "One thread per job. Emails and notes in the same timeline.",
    spark: "Reply on a thread, mark a thread read, mark the whole inbox read, link an email to a job.",
    shot: { src: "/features/inbox.png", label: "The Inbox, one thread per job" },
  },
  {
    id: "job",
    eyebrow: "Step 2 · Web",
    title: "The email becomes a job.",
    body:
      "On the email, choose Create job from email. One screen opens with the customer and the job already started from the message: the sender's name and email address, the subject as the job title, the message as the description. Add the address from the built-in lookup, pick who is doing it, and press create. You land on the job record, and the email you started from is attached to it.",
    points: [
      "The screen's sections, in order: Customer · Job · Assign to · Documents · Prepare an invoice.",
      "The address field is a real address lookup, so the job carries coordinates and shows on its map.",
    ],
    spark:
      "Open a job off an email and attach the email to it, or link an email to a job that already exists.",
    confirm: "SPARK proposes the action and shows the details. It only runs when you press Confirm.",
    shot: {
      label: "New job from email, over the Inbox",
      hint: "Screenshot to add — the guided job-setup screen",
    },
  },
  {
    id: "quote",
    eyebrow: "Step 3 · Web",
    title: "The quote gets built by speaking or by typing.",
    body:
      "Open the quote and type the lines, or press Record voice, describe the job the way you would to a mate, then press Autofill with AI. It comes back as labour lines and material lines with quantities and prices you can edit. For parts on their own, say “two double sockets, twenty metres of 2.5 twin and earth, one 32 amp RCBO” and they arrive as priced lines. Nothing is sent yet.",
    points: [
      `Before you send, the quote shows the total, the TradePals fee at ${FEE}, and what you receive.`,
      `The ${FEE} fee is only taken when the customer pays through TradePals.`,
      "The prices the AI returns are typical UK trade prices for you to adjust, not a live supplier feed.",
    ],
    spark: "Create the quote, then patch it field by field.",
    shot: {
      src: "/screenshots/app-dashboard-quotes-new-desktop.png",
      label: "The quote builder, with Record voice and Autofill with AI",
    },
  },
  {
    id: "send",
    eyebrow: "Step 4 · Web",
    title: "The quote goes out, and the answer comes back however the customer likes.",
    body:
      "Save the official quote and the job moves to Quoted, with “Official quote saved” on its timeline. Send it and the customer gets it by email. There is no portal for them to register for and no chat thread to keep an eye on. They ring you, or they reply, and you move the job on. That is deliberate: the customer should not have to learn your software to say yes.",
    points: [
      "Job stages, in order: New · Quoted · Scheduled · On the way · On site · In progress · Awaiting parts · Completed · Invoiced · Paid. Cancelled sits off the pipeline.",
      "Invoiced and Paid are only selectable by someone who can see money, so the list above is the owner's view.",
    ],
    spark: "Send the quote, set the job's stage.",
    shot: { src: "/hero/job-detail.png", label: "The job record, its stage and its timeline" },
  },
  {
    id: "schedule",
    eyebrow: "Step 5 · Web",
    title: "It goes on the calendar with a name against it.",
    body:
      "Drag the job from the unscheduled rail onto the day. Drag the bottom edge to set how long it will take. Slots snap to fifteen minutes and the block shows its start and finish. Click the avatar on the block to hand it to an engineer. Each engineer gets a private calendar link they can subscribe to in Google, Apple or Outlook, so the day shows up next to everything else in their life.",
    points: [
      "Every engineer has their own colour on the calendar, so a week reads at a glance.",
      "Project deadlines and certificate re-inspection dates sit on the same calendar, read-only.",
      "A staff member sees only the jobs assigned to them, and no job values. That is enforced on the server: the money columns are not even read for them.",
    ],
    spark: "Schedule the job, reassign it.",
    shot: { src: "/features/schedule.png", label: "The week grid, one colour per engineer" },
  },
  {
    id: "site",
    eyebrow: "Step 6 · Phone and web",
    title: "The work happens, and the record fills itself in.",
    body:
      "On site the engineer opens the job on their phone, reads what the customer asked for and adds notes as they go. Those notes come back into the office Inbox under that job's thread, so nobody has to ask how it went. Back at the desk, before and after photos with a caption of what was done attach to the same job.",
    caption: "Notes on the phone. Photo pairs on the record. One job, one history.",
    spark: "Add a note to the job, reply on the job thread.",
    shot: {
      label: "A job's notes on the phone",
      hint: "Screenshot to add — shoot it from the live App Store build",
      ratio: "4 / 5",
    },
  },
  {
    id: "certificate",
    eyebrow: "Step 7 · Phone and web",
    title: "The certificate gets filled on site, not at the kitchen table.",
    body:
      "Pick the certificate the job needs. Then either talk through the installation and press Autofill with AI, or photograph the board, the circuit labels and any paperwork, several photos at once, and let it read them together. It drafts the header details, a row per way on the consumer unit for the schedule of test results, and the observations coded C1, C2, C3 and FI. You check every field, correct what it got wrong, and set it complete. Nothing is issued in your name that you have not read.",
    points: [
      "The certificates, by name: EIC · EICR · Minor Works · PAT · Fire alarm (BS 5839) · Emergency lighting (BS 5266) · EV charger · Solar PV · Battery storage · G98/G99 DNO notification.",
      "The certificate hangs off the live job record, not a separate forms library. Open the job and it is listed there.",
      "When the job is done, bundle its completed certificates and saved test-result and RAMS files into one branded handover pack for the client.",
      "Also on the tool shelf: schedule of test results, circuit schedule, RAMS, danger notification, service and callout report, and the design calculators.",
    ],
    spark: "Set a certificate's status, link a certificate to the job, unlink it.",
    shot: { src: "/hero/certificate.png", label: "The certificate editor" },
  },
  {
    id: "invoice",
    eyebrow: "Step 8 · Web",
    title: "The invoice follows the quote.",
    body:
      "Once your bank is connected, mark the job complete and the invoice goes out on its own, carrying the amount from the quote. Do it by hand if you would rather, and the builder shows you the finished PDF as you edit, the real document rather than a preview of it. The customer gets the PDF attached, the lines itemised in the email, and a link to pay. The amount is always worked out on our server from the job, never taken from the browser.",
    points: [
      `Before you send, the invoice shows the total, the TradePals fee at ${FEE}, and what you receive.`,
      "The automatic send needs a connected bank, an amount and a customer email. Without those it stays in your hands.",
    ],
    spark: "Draft the invoice, edit it, send it, mark it paid, mark the job complete.",
    confirm: "Every one of those runs only after you press Confirm.",
    shot: { src: "/hero/invoice.png", label: "The invoice builder, with the live PDF alongside" },
  },
  {
    id: "payment",
    eyebrow: "Step 9 · Customer",
    title: "The customer pays by card without leaving the page.",
    body:
      "The pay link opens a plain page with a card field on it. No account to create, no password, no redirect to somebody else's checkout, so they finish where they started. Your firm is the merchant on the charge, so your business name is what shows on their card statement and on the receipt. When the payment clears, the invoice marks itself paid and the job moves to Paid. If they hand you cash or do a bank transfer instead, you mark it paid yourself.",
    points: [
      "The page handles every state honestly: payable, already paid, refunded, link not found, and bank not connected yet.",
    ],
    shot: {
      label: "The customer pay page, with the card field",
      hint: "Screenshot to add — capture it as it renders today",
    },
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
            lede="This is the whole route through TradePals. Ten steps, in the order the software actually does them. The office runs on the web. The field runs on the phone. Both are looking at the same job record."
          />
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
            Nothing below is a plan for a future version. Every step is a screen that exists in the
            product today.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-4 text-[13px] text-faint">
            Free to use. {FEE} only when an invoice is paid through the app.
          </p>
        </div>
        <div className="mt-12">
          <ShotFrame
            src="/screenshots/app-dashboard-jobs-desktop.png"
            label="The Jobs list, the record every step below writes to"
            ratio="16 / 9"
            priority
          />
        </div>
      </Section>

      {/* 2 · Two surfaces, one record */}
      <Section id="surfaces">
        <SectionHead
          eyebrow="Two surfaces"
          title="The office runs on the web, the field runs on the phone."
          lede="Both surfaces read and write the same job on the same database. Add a note on site and it appears in the office Inbox under that job's thread. Change a job at the desk and the phone has it the next time the engineer opens their list. There is no export, no sync button and no second version of the truth."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card>
            <ShotFrame
              src="/screenshots/app-dashboard-inbox-desktop.png"
              label="The web Control Center, on the Inbox"
            />
            <p className="mt-5 text-[15px] font-semibold text-ink">The web Control Center</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              app.tradepals.co. Inbox, schedule, jobs, projects, customers, tools, certificates,
              documents, quotes, invoices, money, team and reporting. This is where the business is
              run.
            </p>
          </Card>
          <Card>
            <ShotFrame
              label="The iPhone app, on a job"
              hint="Screenshot to add — shoot it from the live App Store build"
            />
            <p className="mt-5 text-[15px] font-semibold text-ink">The iPhone app</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              The jobs you are assigned, their status, notes and photos as you go, and the
              certificate filled on site. The office side — quoting, invoicing, money — is done on
              the web.
            </p>
          </Card>
        </div>
        <p className="mt-5 text-[13px] text-faint">Android is not launched yet.</p>
      </Section>

      {/* 3–11 · The nine steps that happen inside the product */}
      {STEPS.map((step, i) => (
        <StepRow key={step.id} step={step} flip={i % 2 === 1} />
      ))}

      {/* 12 · Step 10 — the money */}
      <Section id="money">
        <SectionHead
          eyebrow="Step 10 · Money"
          title={`The money goes to your bank, and we take ${FEE}.`}
          lede="Payments settle straight into the firm's own bank account. We are not a middleman holding your takings for a week. The fee comes off at that moment. There is no monthly bill, no per-seat fee and no charge for a quiet month. Connect the bank once in Settings, then never think about it again."
        />
        <div className="mt-10">
          <StatPanel
            lead={{
              figure: FEE,
              label: "taken when an invoice is paid through the app, and only then",
            }}
            stats={[
              { figure: "£0", label: "a month. No subscription, no setup fee, no minimum" },
              { figure: "£0", label: "per extra person on the firm" },
            ]}
            note={
              <>
                Every feature is included for everyone. There are no plans and no tiers to compare.
                The Money page shows what came in, what you earned, what is available to pay out and
                what is still outstanding.
              </>
            }
          />
        </div>
        <p className="mt-5 text-[13px] leading-relaxed text-faint">
          The {FEE} fee is only taken when the customer pays through TradePals.
        </p>
      </Section>

      {/* 13 · SPARK */}
      <Section id="spark">
        <Panel pad="roomy">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <div>
              <SectionHead
                tone="panel"
                eyebrow="SPARK"
                title="SPARK can do most of that for you, and it always asks first."
                lede="SPARK is the assistant that sits over the whole account. Ask it in plain words. It can create the job, build the quote, book the engineer, send the invoice, mark it paid, write the note. Around seventy things it can change, all of them things you could do yourself in the app. Before it changes anything it shows you what it is about to do and waits. You press Confirm, or you press Cancel."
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
              label="SPARK, mid-conversation, waiting on a Confirm"
            />
          </div>
        </Panel>
      </Section>

      {/* 14 · The record */}
      <Section id="record">
        <SectionHead
          eyebrow="The record"
          title="At the end of it, one job holds the whole story."
          lede="The enquiry that started it. The quote you saved and sent. Who did the work and how long it took. The notes from site and the photos. The certificate. The invoice and the payment. It is all on one record, in order, because every step above wrote to the same place instead of to a folder, a spreadsheet and a WhatsApp thread."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Card>
            <p className="text-[15px] font-semibold text-ink">One timeline</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Job milestones are timestamped on the job&apos;s own timeline: the quote saved, the
              job completed, the invoice sent, the payment in.
            </p>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">One customer</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              The customer&apos;s other jobs, documents and certificates hang off the same customer
              record, so the next call starts with their history open.
            </p>
          </Card>
          <Card>
            <p className="text-[15px] font-semibold text-ink">One source for everything else</p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Handover packs, reporting and your accounts software all read from it. Xero,
              QuickBooks and FreeAgent are the accounting connections we have.
            </p>
          </Card>
        </div>
      </Section>

      {/* 15 · Close */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Run your next job through it and see.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-panel-muted">
            Signing up is free and there is nothing to cancel. If you would rather look before you
            type anything, the demo is the real app with example jobs already in it.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-panel-ink px-5 py-3 text-[15px] font-semibold text-panel transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:border-panel-muted"
            >
              Try the live demo
            </Link>
          </div>
          <p className="mt-6 text-[13px] text-panel-muted">
            Free to use. {FEE} only when an invoice is paid through the app. No seat fees.
          </p>
        </Panel>
      </Section>
    </main>
  );
}

/**
 * One step of the walkthrough: the shot on one side, the copy on the other,
 * alternating down the page. Composed from Section · SectionHead · ShotFrame —
 * no bespoke layout, so every row shares the site's gutter and rhythm.
 */
function StepRow({ step, flip }: { step: Step; flip: boolean }) {
  return (
    <Section id={step.id}>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={flip ? "lg:order-2" : undefined}>
          <ShotFrame
            src={step.shot.src}
            label={step.shot.label}
            hint={step.shot.hint}
            ratio={step.shot.ratio}
          />
          {step.caption ? (
            <p className="mt-3 text-[13px] leading-relaxed text-faint">{step.caption}</p>
          ) : null}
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

          {step.spark || step.confirm ? (
            <dl className="mt-7 space-y-2.5 rounded-2xl bg-well p-5">
              {step.spark ? (
                <div className="sm:flex sm:gap-3">
                  <dt className="shrink-0 text-[13.5px] font-semibold text-ink">SPARK can</dt>
                  <dd className="text-[13.5px] leading-relaxed text-muted">{step.spark}</dd>
                </div>
              ) : null}
              {step.confirm ? (
                <div className="sm:flex sm:gap-3">
                  <dt className="shrink-0 text-[13.5px] font-semibold text-ink">You confirm</dt>
                  <dd className="text-[13.5px] leading-relaxed text-muted">{step.confirm}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

const SPARK_POINTS = [
  "It runs the same code you do, so your own permissions still apply. It cannot do anything on your account that your account cannot do.",
  "When it acts, it takes you to the real editable page, not a read-only summary, so you can see the change where you would have made it.",
  "It never starts on its own. Nothing runs in the background, and nothing reads your email unless you turn that on.",
  "Paying money out is the one action it treats as serious, and it asks accordingly.",
];
