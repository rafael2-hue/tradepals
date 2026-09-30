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
    "EICR, EIC, PAT, fire alarm, EV and solar certificates. Speak it or photograph the board, then review and sign.",
};

/**
 * /certificates (docs/copy/certificates.md) — the compliance page.
 *
 * THE RULE THAT SHAPES THIS PAGE (plan §7a): **no certificate count, anywhere.**
 * A competitor ships roughly six times as many forms as we do, so a number invites
 * the one comparison we lose. Name the types, never total them.
 *
 * The second rule is professional liability, not marketing: the AI **drafts**, the
 * certifying electrician reviews and signs. Section 3 exists solely to say it.
 * DO NOT REMOVE, and do not let a trim soften it.
 *
 * Load-bearing, keep whatever else goes: the C1/C2/C3/FI wording (verbatim from
 * the app), the IET Guidance Note 3 attribution, the "our documents, not a
 * licensed copy" line, the BS 7671 copyright note, the RAMS "tailor it for the
 * site" caveat, the handover "still listed in the contents" caveat, the send-size
 * limit, and the dated Tradify price source.
 *
 * Trimmed 2026-07-31 from ~2,300 words to under 650. Deleted whole: the FAQ (every
 * answer repeated a section above it), the standalone photo-capture, job-record,
 * handover and mobile sections (folded into §2 and §7).
 *
 * Palette: exactly one blue element on the page — the 3.9% figure. Blue is
 * money-only (CLAUDE.md #2).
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
              lede="Photograph the board and your test sheet and Capture fills in the certificate. You check each section and sign."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={APP_SIGNUP_URL} className={BTN_PRIMARY}>
                Get started free
              </Link>
              <Link href="/demo/capture" className={BTN_UTILITY}>
                Try Capture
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

      {/* 2 · Autofill — voice and photo, one section. */}
      <Section id="autofill">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionHead
              eyebrow="Capture and voice autofill"
              title="Photograph the board, or just say it."
              lede="Capture reads the board, the circuit chart and your test sheet into a row per way, and flags anything it isn't sure of. Or talk to it like your apprentice and the boxes fill in."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>Defects come back with a code, a location and a recommended action.</li>
              <li>If a recording or a set of photos is too big to send, it says so.</li>
            </ul>
          </div>
          <ShotFrame
            src="/environments/fuse-board.jpg"
            label="A consumer unit, photographed on site."
            ratio="4 / 3"
          />
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CODES.map((c) => (
            <Card key={c.code}>
              <CardText title={c.code}>{c.meaning}</CardText>
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          The classification codes and their wording are from IET Guidance Note 3.
        </p>
      </Section>

      {/* 3 · The boundary. Deliberately plain: type only, no screenshot. */}
      <Section id="boundary">
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            title="The AI drafts. You review, sign and issue."
            lede="Nothing is issued until you have read it. It does not decide whether an installation is safe, and it does not sign."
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

      {/* 4 · The certificate types. No count, no total, no "and more" (plan §7a). */}
      <Section id="types">
        <SectionHead
          eyebrow="What you can issue"
          title="Every type follows the layout of the real form."
          lede="Our documents, built to the published layouts, on your letterhead. Not a licensed copy of anyone's model form."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TYPES.map((t) => (
            <Card key={t} pad="tight">
              <CardText title={t} />
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          Not listed?{" "}
          <Link href="/feedback" className="font-medium text-ink underline underline-offset-2">
            Tell us what you issue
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

      {/* 5 · The compliance tools */}
      <Section id="tools">
        <SectionHead
          eyebrow="Compliance tools"
          title="The paperwork either side of the certificate is here too."
          lede="Each one fills by voice. All but RAMS also fill from a photo."
        />

        <div className="mt-10">
          <ShotFrame
            src="/screenshots/app-dashboard-tools-desktop.png"
            label="The tools catalogue."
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

      {/* 6 · Calculators */}
      <Section id="calculators">
        <SectionHead
          eyebrow="On the tools"
          title="The calculators sit in the same app."
          lede="Nine of them."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CALCULATORS.map((c) => (
            <Card key={c} pad="tight">
              <CardText title={c} />
            </Card>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">
          The BS 7671 tables are copyright, so we do not copy them in. You read the figure
          from your own copy, so the answer matches the edition you hold.
        </p>
      </Section>

      {/* 7 · Where it lives — job record, handover pack and the phone, in one. */}
      <Section id="job-record">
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
              eyebrow="Where it lives"
              title="A certificate belongs to a job, not a folder."
              lede="Link the job to a customer and the client details fill themselves."
            />
            <ul className="mt-8 space-y-3 text-[14px] leading-relaxed text-muted">
              <li>The Certificate tab shows what is issued and what is outstanding.</li>
              <li>
                Engineers get the certificate tools without the money. Values are left out of
                the database read, not just the screen.
              </li>
              <li>
                One branded handover pack: your cover, the certificates and the job&apos;s files
                in one PDF. Anything that cannot be merged is still listed in the contents.
              </li>
              <li>The same record on the van phone and the office desk.</li>
            </ul>
            <div className="mt-8">
              <AppStoreBadge href={APP_STORE_URL} />
            </div>
          </div>
        </div>
      </Section>

      {/* 8 · What it costs. The 3.9% is the one blue element on this page. */}
      <Section id="pricing">
        <Panel pad="roomy">
          <SectionHead
            tone="panel"
            title="Certifying costs nothing."
            lede="No certificate module, no add-on, no per-seat price."
          />

          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            <div>
              <p className="text-[clamp(2.5rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.04em] text-panel-ink">
                £0
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-panel-muted">
                Everything on this page, for everyone in the firm.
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
            Tradify publishes £34 to £44 per user per month,{" "}
            <a
              href="https://www.tradifyhq.com/en-gb/pricing"
              target="_blank"
              rel="noreferrer noopener"
              className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
            >
              read on 30 July 2026
            </a>
            . More on{" "}
            <Link href="/switch" className="underline decoration-panel-line underline-offset-4 hover:text-panel-ink">
              switching
            </Link>
            .
          </p>
        </Panel>
      </Section>

      {/* 9 · Final CTA */}
      <Section rhythm="loose">
        <Panel pad="roomy" className="text-center">
          <h2 className="mx-auto max-w-2xl text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-panel-ink">
            Certify the job before you leave it.
          </h2>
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
   The observation codes are the app's own wording verbatim
   (src/lib/certificates-types.ts:68-75) — a paraphrase here would be a
   professional-liability problem, not a style one. Do not reword them. */

const CODES = [
  { code: "C1", meaning: "Danger present. Risk of injury. Immediate remedial action required." },
  { code: "C2", meaning: "Potentially dangerous. Urgent remedial action required." },
  { code: "C3", meaning: "Improvement recommended." },
  { code: "FI", meaning: "Further investigation required without delay." },
];

const BOUNDARY = [
  {
    title: "It omits what it cannot read.",
    body: 'The instruction is "never invent values".',
  },
  {
    title: "Every field stays editable.",
    body: "You correct it on the same screen.",
  },
  {
    title: "You issue it, not the app.",
    body: "It stays In progress until you mark it Completed. Your name goes in the declaration.",
  },
];

const TYPES = [
  "EICR — Electrical Installation Condition Report",
  "EIC — Electrical Installation Certificate",
  "Minor Works Certificate",
  "PAT — appliance testing",
  "Fire alarm — BS 5839",
  "Emergency lighting — BS 5266-1",
  "EV charger — BS 7671 Section 722",
  "Solar PV — BS 7671 Section 712",
  "Battery storage",
  "G98/G99 — DNO notification",
];

const COMPLIANCE_TOOLS = [
  {
    name: "Schedule of Test Results",
    body: "One row per circuit. Export to Excel.",
  },
  {
    name: "Circuit schedule",
    body: "The consumer-unit door legend.",
  },
  {
    name: "Service and callout report",
    body: "Fault, findings, work done and parts.",
  },
  {
    name: "RAMS pack",
    body: "A standard risk assessment. Tailor it for the site, because a generic pack is not a site-specific assessment.",
  },
  {
    name: "Electrical Danger Notification",
    body: "The notice you leave for a C1 or C2.",
  },
];

const CALCULATORS = [
  "Cable size",
  "Voltage drop",
  "Max Zs",
  "Adiabatic",
  "Conduit and trunking fill",
  "Load and diversity",
  "R1+R2 expected",
  "RCD disconnection time",
  "Lighting",
];
