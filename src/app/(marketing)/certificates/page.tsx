import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import SectionHead from "@/components/marketing/SectionHead";
import Card, { CardText } from "@/components/marketing/Card";
import { Panel } from "@/components/marketing/StatPanel";
import ShotFrame from "@/components/marketing/ShotFrame";
import { AppStoreBadge } from "@/components/ui/AppStoreBadge";
import { APP_SIGNUP_URL, APP_STORE_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Electrical certificates | TradePals",
  description:
    "EICR, EIC, PAT, fire alarm, emergency lighting, EV, solar and storage certificates. Speak it or photograph the board, then review and sign. Free to use.",
};

/**
 * /certificates (docs/copy/certificates.md) — the compliance page.
 *
 * THE RULE THAT SHAPES THIS PAGE (plan §7a): **no certificate count, anywhere.**
 * A competitor ships roughly six times as many forms as we do, so a number invites
 * the one comparison we lose. The argument is the layer above the form — speak it
 * or photograph the board and the observations are drafted, it hangs off a live job
 * record, it flows into the handover pack, and none of it is behind a subscription.
 * Name the types, never total them.
 *
 * The second rule is professional liability, not marketing: the AI **drafts**, the
 * certifying electrician reviews and signs. Every line here is written so that it
 * cannot be read the other way round. See section 4, which exists solely to say it.
 *
 * Palette: exactly one blue element on the page — the 3.9% figure in "What it
 * costs". Blue is money-only (CLAUDE.md #2).
 */

const BTN_PRIMARY =
  "inline-flex items-center rounded-xl bg-ink px-5 py-3 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90";
const BTN_UTILITY =
  "inline-flex items-center rounded-xl border border-line bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas";

export default function CertificatesPage() {
  return (
    <main className="flex-1">
      {/* 1 · Hero */}
      <Section rhythm="tight">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div>
            <SectionHead
              as="h1"
              eyebrow="Certificates and compliance"
              title="Certify on site, not at the kitchen table."
              lede="The certificate is the last thing between finishing the work and getting paid, and it is the thing that ends up on the sofa at nine at night. TradePals moves it back to the job. Speak the details into your phone while you are standing at the board, or photograph the board and let AI draft the tables. Then read it, correct it, and sign it off yourself."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={APP_SIGNUP_URL} className={BTN_PRIMARY}>
                Get started free
              </Link>
              <Link href="/demo/tools" className={BTN_UTILITY}>
                Try the live demo
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-muted">
              Free to use. No subscription, no seats.
            </p>
          </div>
          <ShotFrame
            src="/hero/certificate.png"
            label="The certificate editor in TradePals."
            priority
          />
        </div>
      </Section>

      {/* 2 · Autofill with AI */}
      <Section id="autofill">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionHead
              eyebrow="Autofill with AI"
              title="Say it out loud and the boxes fill in."
              lede="Press Autofill with AI, talk the way you would talk to your apprentice, and press it again. The client, the installation address, the supply and earthing arrangement, the dates, the observations and the test results are read out of what you said and put in the right boxes. It works the same way on every certificate type, because each form tells the AI exactly which fields and which table columns it is allowed to return."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>One button. First press records, second press fills.</li>
              <li>
                Works with the phone in your top pocket and the board open in front of you.
              </li>
              <li>
                If a recording is too long to send in one go, it tells you to record a shorter
                clip instead of failing silently.
              </li>
            </ul>
          </div>
          <ShotFrame
            label="The certificate editor, filling from voice."
            hint="Crop tight on the PageHeader action cluster with the recording pill active — CertHeaderActions.tsx."
          />
        </div>
      </Section>

      {/* 3 · Photo Capture with AI */}
      <Section id="photo-capture">
        <SectionHead
          eyebrow="Photo Capture with AI"
          title="Photograph the board and the schedule fills in."
          lede="Take several photos in one go — the consumer unit, the circuit labels, a rating plate, the client's old paper certificate — and they are read together. You get one row per way on the board, in circuit order, with the columns it could read filled and the ones it could not left empty. Where it can see a defect, it drafts the observation with a classification code, the location and a recommended action."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <ShotFrame
            src="/environments/fuse-board.jpg"
            label="A consumer unit, photographed on site."
            ratio="4 / 3"
          />
          <ShotFrame
            label="The Schedule of Test Results, drafted from that photo."
            hint="Screenshot the circuits grid in CertificateEditor after a photo autofill — CertificateEditor.tsx:29-56."
            ratio="4 / 3"
          />
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CODES.map((c) => (
            <Card key={c.code}>
              <CardText title={c.code}>{c.meaning}</CardText>
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          These are the standard classification codes and the wording from IET Guidance Note 3,
          because that is what the inspector records against.
        </p>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-muted">
          There is a limit on how much you can send at once. If the photos are too large
          together it says so and asks for fewer or smaller ones, rather than failing quietly.
        </p>
      </Section>

      {/* 4 · The boundary. Deliberately plain: type only, no screenshot. */}
      <Section id="boundary">
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            title="The AI drafts. You review, sign and issue."
            lede="This matters more than the speed. Nothing is issued until you have read it. The AI is told to leave out anything it cannot determine and never to invent a value, the certificate stays In progress until you mark it Completed yourself, and your name goes in the declaration and signature block at the bottom of the form. It fills the paperwork in. It does not decide whether an installation is safe, and it does not sign anything."
          />
          <div className="mt-10 grid gap-8 border-t border-panel-line pt-8 sm:grid-cols-3">
            {BOUNDARY.map((b) => (
              <div key={b.title}>
                <p className="text-[15px] font-semibold text-panel-ink">{b.title}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-panel-muted">{b.body}</p>
              </div>
            ))}
          </div>
        </Panel>
      </Section>

      {/* 5 · The certificate types. No count, no total, no "and more" (plan §7a). */}
      <Section id="types">
        <SectionHead
          eyebrow="What you can issue"
          title="Every type follows the layout of the form it is meant to be."
          lede="The title block, the form reference, the section order, the boxed field grids, the schedules, the classification key and the declaration all sit where an inspector expects to read them. The EICR and the EIC print as the full multi-page set with their schedules; the rest are single-sheet A4. All of it on your letterhead, with your logo and company details at the top. These are our documents built to the published layouts, not a licensed copy of anyone's model form."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TYPES.map((t) => (
            <Card key={t.name}>
              <CardText title={t.name}>{t.body}</CardText>
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          Every one of them gets a reference number the moment you create it, in the form
          EICR-2026-4821, so it is filed before you have typed anything.
        </p>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-muted">
          Need a form that is not here? Tell us what you issue and how often —{" "}
          <Link href="/feedback" className="font-medium text-ink underline underline-offset-2">
            give feedback
          </Link>
          . What has shipped, and when, is on{" "}
          <Link href="/whats-new" className="font-medium text-ink underline underline-offset-2">
            What&apos;s new
          </Link>
          .
        </p>

        <div className="mt-10">
          <ShotFrame
            src="/screenshots/app-dashboard-certificates-desktop.png"
            label="The certificates list in TradePals."
          />
        </div>
      </Section>

      {/* 6 · The job record */}
      <Section id="job-record">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionHead
              eyebrow="Where it lives"
              title="A certificate belongs to a job, not a folder."
              lede="A form library gives you a PDF and leaves you to file it. Here the certificate is attached to the job, and the job already knows who the customer is. Link the two and the client name, address, phone and email come off the customer record, so you are not retyping an address you have typed three times already. The job's Certificate tab tells you, for each certificate, whether it is issued, in progress or not started, and what is outstanding before it can be issued."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>Open the job, open the Certificate tab, open the certificate. One trail, no searching.</li>
              <li>Link it to a customer and the client details fill themselves from the contact record.</li>
              <li>
                Your engineers can be given the certificate tools without being given the money.
                Values and quotes are hidden from them in the database read, not just greyed out
                on screen.
              </li>
            </ul>
          </div>
          <ShotFrame
            label="The job's Certificate tab."
            hint="Screenshot /dashboard/jobs/<id> with the Certificate tab selected — JobCertificates.tsx."
          />
        </div>
      </Section>

      {/* 7 · The compliance tools */}
      <Section id="tools">
        <SectionHead
          eyebrow="The rest of the compliance job"
          title="The paperwork either side of the certificate is here too."
          lede="The certificate is one document. The day also produces test schedules, board legends, callout reports, risk assessments and, when you find something dangerous, a notice you have to leave behind. Every one of those fills by voice, and all but the RAMS pack also fills from a photo. They save into your Documents library, and the callout report can be filed against the job, the project or the customer."
        />

        <div className="mt-10">
          <ShotFrame
            src="/screenshots/app-dashboard-tools-desktop.png"
            label="The tools catalogue, as the engineer sees it."
          />
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {COMPLIANCE_TOOLS.map((t) => (
            <Card key={t.name}>
              <CardText title={t.name}>{t.body}</CardText>
            </Card>
          ))}
        </div>
      </Section>

      {/* 8 · Calculators */}
      <Section id="calculators">
        <SectionHead
          eyebrow="On the tools"
          title="The calculators sit in the same app as the certificate."
          lede="Nine of them, for the arithmetic you would otherwise do on the back of a wago packet. Each one prints the regulation it works from, and the formula where there is one, so you can check it."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CALCULATORS.map((c) => (
            <Card key={c.name}>
              <CardText title={c.name}>{c.body}</CardText>
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          The tables in BS 7671 and the On-Site Guide are copyright, so we do not copy them in.
          You read the figure from your own copy and enter it, and the calculator does the sum.
          That way the answer is against the edition you actually hold.
        </p>

        <div className="mt-10">
          <ShotFrame
            src="/screenshots/app-dashboard-tools-calculators-desktop.png"
            label="The calculators in TradePals."
          />
        </div>
      </Section>

      {/* 9 · Handover pack */}
      <Section id="handover">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionHead
              eyebrow="What the client keeps"
              title="The client gets one branded pack, not a pile of attachments."
              lede="Pick the job. Its completed certificates and the files you have saved against it are already ticked. Press Build pack and you get a single PDF with your cover page, a summary page for each certificate, and the PDFs and photos you picked merged onto the end. It saves into Documents against that job, so the copy you sent and the copy you hold are the same file."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>Choose a customer or a job and the selection is made for you.</li>
              <li>Your cover, your logo, your brand colour.</li>
              <li>
                Anything that cannot be merged into a PDF — a spreadsheet, for instance — is
                still listed in the contents, so nothing quietly disappears.
              </li>
            </ul>
          </div>
          <ShotFrame
            src="/screenshots/app-dashboard-tools-handover-desktop.png"
            label="The handover pack builder."
          />
        </div>
      </Section>

      {/* 10 · On the phone */}
      <Section id="mobile">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1fr] lg:gap-14">
          <div className="mx-auto w-full max-w-[300px]">
            <ShotFrame
              src="/screenshots/app-dashboard-certificates-new-mobile.png"
              label="Starting a certificate on a phone."
              ratio="9 / 16"
            />
          </div>
          <div>
            <SectionHead
              eyebrow="Where the work happens"
              title="It is built for the phone in your hand at the board."
              lede="The camera button opens the rear camera, not a file picker. The certificate editor, the test schedule and the calculators are all built to work on a phone screen, and there is a TradePals app on the App Store. Whatever you fill in standing at the consumer unit is the same record the office opens."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>Photo capture opens the rear camera straight away.</li>
              <li>
                Download opens a real PDF the phone can save or share, not a print dialog.
              </li>
              <li>The same account, the same certificate, on the van phone and the office desk.</li>
            </ul>
            <div className="mt-8">
              <AppStoreBadge href={APP_STORE_URL} />
            </div>
          </div>
        </div>
      </Section>

      {/* 11 · What it costs. The 3.9% is the one blue element on this page. */}
      <Section id="pricing">
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            title="Certifying costs nothing."
            lede="There is no certificate module, no compliance add-on and no per-seat price. Everything on this page is included for everyone in the firm. The only money TradePals takes is 3.9% of an invoice that your customer pays through the app — and if they pay you by bank transfer or in cash, nothing."
          />

          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            <div>
              <p className="text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.04em] text-panel-ink">
                £0
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-panel-muted">
                To use the certificates, the tools and the calculators, for everyone in the firm.
              </p>
            </div>
            <div>
              <p className="text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.04em] text-brand-500">
                3.9%
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-panel-muted">
                Only on an invoice paid through the app.
              </p>
            </div>
            <div>
              <p className="text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.04em] text-panel-ink">
                £0
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-panel-muted">In a quiet month.</p>
            </div>
          </div>

          <p className="mt-10 border-t border-panel-line pt-5 text-[13px] leading-relaxed text-panel-muted">
            For contrast, Tradify publishes £34 to £44 per user per month. Ten people on their
            £37 Pro plan is £4,440 a year before anyone has issued a certificate. Prices as{" "}
            <a
              href="https://www.tradifyhq.com/en-gb/pricing"
              target="_blank"
              rel="noreferrer noopener"
              className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
            >
              published on 30 July 2026
            </a>
            . More on that in{" "}
            <Link href="/switch" className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink">
              coming from Tradify or Commusoft
            </Link>
            .
          </p>
        </Panel>
      </Section>

      {/* 12 · FAQ */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <SectionHead eyebrow="FAQ" title="These are the questions that come up most." />
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-line bg-paper px-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="shrink-0 text-[20px] font-normal leading-none text-faint transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* 13 · Final CTA */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Certify the job before you leave it.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-panel-muted">
            Free to use. No subscription, no seats, no certificate module to buy.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={APP_SIGNUP_URL}
              className="inline-flex items-center rounded-xl bg-panel-ink px-5 py-3 text-[15px] font-semibold text-panel transition-opacity hover:opacity-90"
            >
              Get started free
            </Link>
            <Link
              href="/demo/tools"
              className="inline-flex items-center rounded-xl border border-panel-line px-5 py-3 text-[15px] font-medium text-panel-ink transition-colors hover:bg-panel-line"
            >
              Try the live demo
            </Link>
          </div>
        </Panel>
      </Section>
    </main>
  );
}

/* ── Content ──────────────────────────────────────────────────────────────────
   Every string below traces to code. The observation codes are the app's own
   wording verbatim (src/lib/certificates-types.ts:68-75), because on this page a
   paraphrase would be a professional-liability problem rather than a style one. */

const CODES = [
  { code: "C1", meaning: "Danger present. Risk of injury. Immediate remedial action required." },
  { code: "C2", meaning: "Potentially dangerous. Urgent remedial action required." },
  { code: "C3", meaning: "Improvement recommended." },
  { code: "FI", meaning: "Further investigation required without delay." },
];

const BOUNDARY = [
  {
    title: "It omits what it cannot read.",
    body: 'The instruction to the model is "never invent values".',
  },
  {
    title: "Every field stays editable.",
    body: "You correct it in the same screen you are looking at.",
  },
  {
    title: "The declaration carries your name.",
    body: "Your position and your registration number go on the form, not ours.",
  },
];

const TYPES = [
  {
    name: "EICR — Electrical Installation Condition Report",
    body: "Inspect and test an existing installation, with coded observations and an overall assessment.",
  },
  {
    name: "EIC — Electrical Installation Certificate",
    body: "Certify new work or an addition, with the schedules attached.",
  },
  {
    name: "Minor Works — Minor Electrical Installation Works Certificate",
    body: "A single-circuit alteration or addition.",
  },
  {
    name: "PAT — portable appliance inspection and test report",
    body: "An equipment register with a result against every item.",
  },
  {
    name: "Fire alarm — BS 5839-1 and BS 5839-6",
    body: "Design, installation, commissioning or periodic, with the zone and device schedule.",
  },
  {
    name: "Emergency lighting — BS 5266-1",
    body: "Completion or periodic, with the luminaire schedule and the duration test.",
  },
  {
    name: "EV charger — BS 7671 Section 722",
    body: "Earthing arrangement, RCD and DC fault protection, and the network operator reference.",
  },
  {
    name: "Solar PV — BS 7671 Section 712 and MCS",
    body: "DC string tests, inverter details and the commissioning date.",
  },
  {
    name: "Battery storage — electrical energy storage system",
    body: "Capacity, chemistry, location, fire separation and isolation.",
  },
  {
    name: "G98/G99 — DNO connection notification",
    body: "Notify the network operator of a generator or storage connection.",
  },
];

const COMPLIANCE_TOOLS = [
  {
    name: "Schedule of Test Results",
    body: "One row per circuit across the Generic Schedule columns: ring continuity, R1+R2, insulation resistance at the test voltage, polarity, measured Zs, RCD disconnection time, RCD and AFDD test buttons. Fill it by voice or from a photo of your handwritten sheet, then export a real Excel file or save it to Documents.",
  },
  {
    name: "Circuit schedule",
    body: "The consumer-unit door legend: way, designation, wiring, reference method, protective device, rating, live and CPC sizes, RCD. Print it, or save it to Documents.",
  },
  {
    name: "Service and callout report",
    body: "Reported fault, findings, work carried out, parts used and recommendations, with the customer's name against it. Talk through the visit once and the five sections write themselves. Save it as a PDF against the job, the project or the customer.",
  },
  {
    name: "RAMS pack",
    body: "A standard electrical risk assessment and method statement to start from — safe isolation, working at height, asbestos, dust, hot works — each hazard scored likelihood by severity and banded, with the method steps and the PPE list. Fill it by voice, then print it to PDF. Tailor it for the site, because a generic pack is not a site-specific assessment.",
  },
  {
    name: "Electrical Danger Notification",
    body: "The one-page notice you leave when an installation is dangerous or potentially dangerous: what you found, what you did, whether it is isolated, and who received it. C1 and C2 only, as it should be.",
  },
];

const CALCULATORS = [
  {
    name: "Cable size",
    body: "The design current and your correction factors give the tabulated capacity the cable has to meet.",
  },
  {
    name: "Voltage drop",
    body: "mV/A/m, current and run length give the drop in volts and as a percentage, checked against the 3% or 5% limit.",
  },
  {
    name: "Max Zs",
    body: "The device type and rating give the maximum earth fault loop impedance, plus the figure to compare against when the reading was taken cold.",
  },
  {
    name: "Adiabatic",
    body: "Fault current, disconnection time and the k factor give the minimum CPC size.",
  },
  {
    name: "Conduit and trunking fill",
    body: "Cable cross-section against the space factor of the containment.",
  },
  {
    name: "Load and diversity",
    body: "Connected load and the diversity allowance give the assessed maximum demand.",
  },
  {
    name: "R1+R2 expected",
    body: "The per-metre resistances and the run length give the reading you should be seeing.",
  },
  {
    name: "RCD disconnection time",
    body: "What the device has to do at half, one and five times its rated tripping current: no trip at half, then the maximum permitted times.",
  },
  {
    name: "Lighting",
    body: "The lumen method gives the number of luminaires needed for the target lux.",
  },
];

const FAQS = [
  {
    q: "Is this your own form, or the model form?",
    a: "It is our document, built to the layout of the model form for that standard: the same title block, the same form reference, the same section order, the same boxed grids and schedules, the same classification key and the same declaration. We do not sell a licensed copy of anyone's model form, and we do not reproduce the copyright tables out of BS 7671. The EICR and the EIC print as the full multi-page set with their schedules; the rest are single-sheet A4, on your letterhead.",
  },
  {
    q: "Does the AI sign the certificate?",
    a: "No. It drafts, and it is told to leave out anything it cannot determine rather than guess. You read every box, correct what is wrong, and the declaration and signature block carry your name, your position and your registration number. The certificate stays In progress until you mark it Completed yourself.",
  },
  {
    q: "Can I get an old paper certificate into the system?",
    a: "Photograph it. The fields are read off the photo into a new record, and you correct anything the camera could not see.",
  },
  {
    q: "Can my engineers issue certificates without seeing what the job is worth?",
    a: "Yes. Certificate tools are on for staff by default, and quotes, invoices and job values are off. The money columns are left out of the database read for those accounts, so it is not just hidden on the screen.",
  },
  {
    q: "What happens to the certificate once it is signed?",
    a: "It stays on the job, and you open it as a PDF or drop it into a branded handover pack with the files you have saved for that job. Send it to the customer however you normally send things.",
  },
  {
    q: "The form I need is not listed. Can you add it?",
    a: "Tell us which one and how often you issue it. Adding a type is a data spec for us, not a rebuild, so it is worth asking. What has shipped, and when, is on What's new.",
  },
];
