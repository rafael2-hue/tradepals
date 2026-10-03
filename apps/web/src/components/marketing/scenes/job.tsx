import type { CSSProperties } from "react";
import {
  Bell,
  Briefcase,
  Calculator,
  Check,
  CreditCard,
  FileText,
  FlaskConical,
  Folder,
  Link as LinkIcon,
  Mail,
  Mic,
  Plug,
  Plus,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Sun,
  Warning,
} from "@/lib/icons";
import Scene from "./Scene";
import { CertificatePage } from "./capture";
import {
  Accent,
  Avatar,
  Backdrop,
  Bar,
  Card,
  Caret,
  Chip,
  Dot,
  Glyph,
  Layer,
  Pending,
  Photo,
  Ring,
  Row,
  Scan,
  T,
  Tick,
  Typed,
  type Hue,
} from "./kit";

/**
 * The rest of the job — inbox, quote, schedule, invoice, payment, SPARK, documents
 * and the certificate catalogue — drawn in the same kit as Capture. Customers and
 * crew are the live demo's (Hartley Electrical), shown by initials on a colour; the
 * people in the pictures are the site photos in /public/environments.
 */

const SHEET = "/capture/sample-sheet.svg";
const ON_THE_TOOLS = "/environments/fuse-board.jpg";
const EV = "/environments/ev-charger.jpg";
const SOLAR = "/environments/solar.jpg";

const at = (s: number) => ({ ["--at" as string]: `${s}s` }) as CSSProperties;

/** A status label with its coloured dot, as in the jobs list. */
function Status({ children, hue, live }: { children: string; hue: Hue; live?: boolean }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap font-medium text-muted" style={{ gap: "0.9cqw", fontSize: "2cqw" }}>
      <Dot hue={hue} live={live} />
      {children}
    </span>
  );
}

/* ── Every job in one record ─────────────────────────────────────────────── */

export function JobRecordScene() {
  const items: [typeof Mail, string, Hue, number][] = [
    [Mail, "Enquiry", "violet", 0.45],
    [FileText, "Quote", "amber", 0.65],
    [ShieldCheck, "Certificate", "green", 0.85],
    [Receipt, "Invoice", "coral", 1.05],
  ];
  return (
    <Scene label="One job record holding the enquiry, quote, certificate, invoice and payment, with a photo from site">
      <Backdrop hue="amber" x={44} y={4} w={54} h={92} round="full" float={2} />
      <Layer x={4} y={5} w={60} at={0} z={2}>
        <Card lift>
          <div className="flex items-center" style={{ padding: "3cqw 3.4cqw", gap: "2cqw" }}>
            <Avatar initials="AP" tone="coral" size={5.4} />
            <div>
              <T s={2.5} weight="semibold">Fault find, tripping RCD</T>
              <T s={2} tone="faint" className="mt-[0.6cqw]">
                Alan Pearce
              </T>
            </div>
          </div>
          {items.map(([icon, label, hue, t]) => (
            <Layer key={label} enter="left" at={t} className="!static">
              <Row>
                <Glyph icon={icon} hue={hue} />
                <T s={2.2}>{label}</T>
                <Bar w={9} className="ml-auto" />
              </Row>
            </Layer>
          ))}
          <Layer enter="left" at={1.3} className="!static">
            <Row className="bg-canvas">
              <Glyph icon={Check} hue="green" />
              <T s={2.2} weight="semibold">Paid</T>
              <span className="ml-auto">
                <Chip tone="money" className="!shadow-none">
                  £180.00
                </Chip>
              </span>
            </Row>
          </Layer>
        </Card>
      </Layer>
      <Layer r={3} y={7} w={34} rotate={4} at={0.3} float={0.5} z={1}>
        <Photo src={ON_THE_TOOLS} lift />
      </Layer>
      <Layer r={6} y={52} w={30} at={0.9} float={1.4} z={3}>
        <div className="rounded-[2cqw] bg-scene-amber-soft shadow-lift" style={{ padding: "2.4cqw" }}>
          <div className="flex items-center" style={{ gap: "1.2cqw" }}>
            <StickyNote className="h-[2.6cqw] w-[2.6cqw] text-scene-amber" />
            <T s={2} weight="semibold">Note</T>
          </div>
          <div className="flex flex-col" style={{ gap: "1cqw", marginTop: "1.4cqw" }}>
            <Bar w="90%" h={1} tone="amber" className="opacity-40" />
            <Bar w="70%" h={1} tone="amber" className="opacity-40" />
          </div>
        </div>
      </Layer>
    </Scene>
  );
}

/* ── A schedule the whole team can see ───────────────────────────────────── */

const CREW: { initials: string; hue: Hue; blocks: [number, number][] }[] = [
  { initials: "DH", hue: "violet", blocks: [[2, 30], [38, 26]] },
  { initials: "SH", hue: "amber", blocks: [[8, 22]] },
  { initials: "JH", hue: "green", blocks: [[4, 18], [26, 40]] },
  { initials: "PP", hue: "coral", blocks: [[14, 34], [56, 24]] },
];

const BLOCK: Record<Hue, string> = {
  violet: "bg-scene-violet-soft border-scene-violet",
  amber: "bg-scene-amber-soft border-scene-amber",
  green: "bg-scene-green-soft border-scene-green",
  coral: "bg-scene-coral-soft border-scene-coral",
};

export function TeamScheduleScene() {
  return (
    <Scene label="The day's schedule for the whole team, with an EV charger job being dropped onto Sam's afternoon">
      <Backdrop hue="green" x={30} y={52} w={70} h={48} />
      <Layer x={3} y={5} w={94} at={0} z={1}>
        <Card lift>
          <div className="flex items-center justify-between" style={{ padding: "2.8cqw 3.4cqw" }}>
            <T s={2.6} weight="semibold">Thursday</T>
            <div className="flex" style={{ gap: "1.2cqw" }}>
              {["8", "10", "12", "2", "4"].map((h) => (
                <T key={h} s={1.8} tone="faint" className="w-[6cqw] text-center">
                  {h}
                </T>
              ))}
            </div>
          </div>
          {CREW.map((c, i) => (
            <Row key={c.initials}>
              <Avatar initials={c.initials} tone={c.hue} size={5} />
              <div className="relative h-[5cqw] flex-1 rounded-[1cqw] bg-canvas">
                {c.blocks.map(([left, width], j) => (
                  <Layer key={j} enter="left" at={0.3 + i * 0.12 + j * 0.1} className="!top-[0.5cqw] !bottom-[0.5cqw]" x={left} w={width}>
                    <span className={`flex h-full items-center rounded-[0.8cqw] border-l-[0.6cqw] ${BLOCK[c.hue]}`} style={{ padding: "0 1.4cqw" }}>
                      <Bar w="70%" h={1} tone={c.hue} className="opacity-50" />
                    </span>
                  </Layer>
                ))}
                {i === 1 ? <Ring x={38} y={4} w={40} h={92} at={1} dashed tone="amber" /> : null}
              </div>
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={38} b={5} w={34} at={0.9} enter="pop" z={3}>
        <div className="s-drift">
          <Card lift style={{ padding: "1.6cqw" }}>
            <div className="flex items-center" style={{ gap: "1.6cqw" }}>
              <span className="block shrink-0 overflow-hidden rounded-[1.2cqw]" style={{ width: "9cqw" }}>
                <Photo src={EV} border={0} ratio="1 / 1" className="!shadow-none" />
              </span>
              <div>
                <T s={2.1} weight="semibold">EV charger install</T>
                <T s={1.7} tone="faint">Rachel Nowak</T>
              </div>
            </div>
          </Card>
        </div>
      </Layer>
      <Layer r={3} b={4} at={1.6} enter="pop" float={0.4} z={3}>
        <Chip icon={Check} tone="green" solid>
          Assigned to Sam
        </Chip>
      </Layer>
    </Scene>
  );
}

/* ── Quote, invoice, get paid ─────────────────────────────────────────────── */

const LINES: [number, string][] = [
  [26, "£270.00"],
  [20, "£86.40"],
  [23, "£42.00"],
];

function InvoiceCard({ pay }: { pay?: boolean }) {
  return (
    <Card lift>
      <div className="flex items-center justify-between" style={{ padding: "3cqw 3.4cqw" }}>
        <div>
          <T s={1.9} tone="faint">Invoice INV-2201</T>
          <T s={2.5} weight="semibold" className="mt-[0.6cqw]">
            Gareth Lloyd
          </T>
        </div>
        <Avatar initials="GL" tone="green" size={5} />
      </div>
      {LINES.map(([w, price], i) => (
        <Row key={price}>
          <Bar w={w} />
          <T s={2.1} className="ml-auto tabular-nums">
            <Typed at={0.5 + i * 0.2} n={price.length}>
              {price}
            </Typed>
          </T>
        </Row>
      ))}
      <div className="border-t border-line" style={{ padding: "2.6cqw 3.4cqw 3.2cqw" }}>
        <div className="flex items-baseline justify-between">
          <T s={2.1} tone="muted">Total</T>
          <T s={3.6} weight="semibold" className="tabular-nums">
            £398.40
          </T>
        </div>
        {pay ? (
          <span className="mt-[2.4cqw] flex items-center justify-center rounded-[1.4cqw] bg-brand-500 font-semibold text-white" style={{ padding: "1.9cqw", fontSize: "2.3cqw", gap: "1.2cqw" }}>
            <CreditCard className="h-[1.2em] w-[1.2em]" /> Pay by card
          </span>
        ) : null}
      </div>
    </Card>
  );
}

/** The invoice, and the moment it's paid. Blue: this is the money. */
export function InvoicePaidScene() {
  return (
    <Scene label="An invoice paid by card, with the payment arriving as a notification">
      <Backdrop hue="amber" x={0} y={18} w={70} h={82} round="full" float={2} />
      <Layer x={8} y={4} w={54} at={0} z={2}>
        <InvoiceCard pay />
      </Layer>
      <Layer r={4} y={14} at={1.1} enter="pop" float={0.6} z={3}>
        <Accent icon={CreditCard} tone="money" size={10} press at={-2.2} />
      </Layer>
      <Layer r={3} b={10} at={1.6} enter="fade" z={3}>
        <span className="s-toast s-in inline-block" style={at(1.6)}>
          <Chip icon={Check} tone="money">
            Paid · £398.40
          </Chip>
        </span>
      </Layer>
    </Scene>
  );
}

/** Mark the job complete and the invoice goes out on its own. */
export function InvoiceSendsScene() {
  return (
    <Scene label="A job marked complete and its invoice sending itself to the customer">
      <Backdrop hue="green" x={0} y={0} w={54} h={78} round="full" float={2} />
      <Layer x={3} y={10} w={46} at={0} z={1}>
        <Card>
          <div className="flex items-center" style={{ padding: "3cqw 3.2cqw", gap: "1.8cqw" }}>
            <Avatar initials="GL" tone="green" size={5} />
            <div>
              <T s={2.3} weight="semibold">Outdoor sockets</T>
              <T s={1.9} tone="faint">Gareth Lloyd</T>
            </div>
          </div>
          <Row>
            <T s={2} tone="muted">Status</T>
            <span className="ml-auto inline-flex items-center rounded-[1cqw] bg-scene-green font-semibold text-white" style={{ gap: "0.8cqw", padding: "1cqw 1.6cqw", fontSize: "2cqw" }}>
              <Check className="h-[1.1em] w-[1.1em]" />
              <span className="s-in s-type inline-block" style={{ ...at(0.6), ["--n" as string]: 9 } as CSSProperties}>
                Completed
              </span>
            </span>
          </Row>
          {[22, 16].map((w) => (
            <Row key={w}>
              <Bar w={w} />
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer r={3} y={4} w={48} at={0.9} enter="right" z={2}>
        <InvoiceCard />
      </Layer>
      <Layer x={30} b={5} at={1.8} enter="pop" float={0.5} z={3}>
        <Chip icon={Send} tone="violet" solid>
          Invoice sent
        </Chip>
      </Layer>
    </Scene>
  );
}

/** The customer's pay page: a card field and a blue button. */
export function PayPageScene() {
  return (
    <Scene label="The customer's pay page with a card field and a Pay button">
      <Backdrop hue="violet" x={14} y={10} w={72} h={90} round="full" float={2} />
      <Layer x={24} y={4} w={52} at={0} z={2}>
        <Card lift style={{ padding: "3.6cqw" }}>
          <div className="flex items-center" style={{ gap: "1.6cqw" }}>
            <Avatar initials="HE" tone="ink" size={4.6} />
            <T s={2.1} weight="semibold">Hartley Electrical</T>
          </div>
          <T s={1.9} tone="faint" className="mt-[3cqw]">
            Invoice INV-2201
          </T>
          <T s={4.6} weight="semibold" className="tabular-nums">
            £398.40
          </T>
          <div className="flex items-center rounded-[1.3cqw] border border-line bg-paper" style={{ marginTop: "2.6cqw", gap: "1.6cqw", padding: "2cqw 2.2cqw" }}>
            <CreditCard className="h-[2.8cqw] w-[2.8cqw] text-faint" />
            <span className="flex items-center font-medium text-ink tabular-nums" style={{ fontSize: "2.3cqw" }}>
              <Typed at={0.7} n={14}>
                4242 4242 4242
              </Typed>
              <Caret h={2.6} at={0.7} />
            </span>
          </div>
          <span className="s-press mt-[2.4cqw] flex items-center justify-center rounded-[1.4cqw] bg-brand-500 font-semibold text-white" style={{ padding: "2.1cqw", fontSize: "2.4cqw", ...at(-2.2) }}>
            Pay £398.40
          </span>
        </Card>
      </Layer>
      <Layer r={8} b={12} at={2} enter="pop" float={0.7} z={3}>
        <Accent icon={Check} tone="money" size={10} />
      </Layer>
    </Scene>
  );
}

/* ── Inbox, quote and sending ─────────────────────────────────────────────── */

/** The enquiry email, and the job made from it. */
export function InboxToJobScene() {
  return (
    <Scene label="A customer's email turned into a new job with one click">
      <Backdrop hue="coral" x={0} y={0} w={66} h={76} />
      <Layer x={3} y={6} w={58} at={0} z={1}>
        <Card>
          <div className="flex items-center" style={{ padding: "3cqw 3.4cqw", gap: "1.8cqw" }}>
            <Avatar initials="GL" tone="green" size={5.2} />
            <div className="flex-1">
              <T s={2.3} weight="semibold">Gareth Lloyd</T>
              <T s={1.8} tone="faint">To: you · 9:41</T>
            </div>
            <Dot hue="violet" live size={1.6} />
          </div>
          <div className="border-t border-line" style={{ padding: "2.8cqw 3.4cqw 3.6cqw" }}>
            <T s={2.6} weight="semibold">Outdoor sockets quote?</T>
            <div className="flex flex-col" style={{ gap: "1.3cqw", marginTop: "2cqw" }}>
              <Bar w="92%" h={1.1} />
              <Bar w="84%" h={1.1} />
              <Bar w="60%" h={1.1} />
            </div>
          </div>
        </Card>
      </Layer>
      <Layer x={10} y={62} at={0.8} enter="pop" z={3}>
        <span className="s-press inline-block" style={at(-2.6)}>
          <Chip icon={Briefcase} tone="ink">
            Create job from email
          </Chip>
        </span>
      </Layer>
      <Layer r={3} y={30} w={42} at={1.4} enter="right" z={2}>
        <Card lift style={{ padding: "3cqw" }}>
          <div className="flex items-center justify-between">
            <T s={1.9} tone="faint">New job</T>
            <Status hue="amber" live>
              New
            </Status>
          </div>
          <T s={2.6} weight="semibold" className="mt-[1cqw]">
            Outdoor sockets + security lights
          </T>
          <div className="flex items-center" style={{ gap: "1.4cqw", marginTop: "2.2cqw" }}>
            <Avatar initials="GL" tone="green" size={4} />
            <Bar w={14} h={1.1} />
          </div>
        </Card>
      </Layer>
    </Scene>
  );
}

/** Say the job; the priced lines come back. */
export function QuoteVoiceScene() {
  const bars = [0.4, 0.7, 1, 0.6, 0.9, 0.5, 0.8, 0.45, 0.75, 0.55];
  return (
    <Scene label="Recording the job by voice and the quote's priced lines filling in">
      <Backdrop hue="amber" x={30} y={12} w={70} h={88} />
      <Layer x={3} y={8} w={40} at={0} z={3}>
        <Card lift style={{ padding: "2.6cqw" }}>
          <div className="flex items-center" style={{ gap: "1.8cqw" }}>
            <Accent icon={Mic} tone="coral" size={6.4} />
            <div className="flex h-[6cqw] flex-1 items-center" style={{ gap: "0.8cqw" }}>
              {bars.map((h, i) => (
                <span key={i} className="s-wave block flex-1 rounded-[0.5cqw] bg-scene-coral" style={{ height: `${h * 100}%`, ...at(-i * 0.13) }} />
              ))}
            </div>
          </div>
        </Card>
      </Layer>
      <Layer r={3} y={18} w={58} at={0.4} z={2}>
        <Card lift>
          <div className="flex items-center justify-between" style={{ padding: "3cqw 3.4cqw" }}>
            <T s={2.6} weight="semibold">Quote</T>
            <T s={1.9} tone="faint">Gareth Lloyd</T>
          </div>
          {LINES.map(([w, price], i) => (
            <Row key={price}>
              <Bar w={w} />
              <T s={2.2} className="ml-auto tabular-nums">
                <Typed at={1.1 + i * 0.35} n={price.length}>
                  {price}
                </Typed>
              </T>
            </Row>
          ))}
          <div className="flex items-baseline justify-between border-t border-line" style={{ padding: "2.6cqw 3.4cqw" }}>
            <T s={2.1} tone="muted">Total</T>
            <T s={3.2} weight="semibold" className="tabular-nums">
              <Typed at={2.2} n={7}>
                £398.40
              </Typed>
            </T>
          </div>
        </Card>
      </Layer>
      <Layer x={6} b={10} at={0.9} enter="pop" float={0.5} z={3}>
        <Chip icon={Sparkles} tone="violet">
          Autofill with AI
        </Chip>
      </Layer>
    </Scene>
  );
}

/** The quote, on its way to the customer. */
export function QuoteSentScene() {
  return (
    <Scene label="The quote emailed to the customer as a PDF">
      <Backdrop hue="violet" x={40} y={0} w={60} h={84} round="full" float={2} />
      <Layer x={6} y={6} w={60} at={0} z={2}>
        <Card lift>
          <div className="flex items-center border-b border-line" style={{ padding: "2.6cqw 3.4cqw", gap: "1.6cqw" }}>
            <T s={1.9} tone="faint">To</T>
            <span className="inline-flex items-center rounded-full bg-well" style={{ gap: "1cqw", padding: "0.6cqw 1.6cqw 0.6cqw 0.6cqw" }}>
              <Avatar initials="GL" tone="green" size={3.6} />
              <T s={2}>Gareth Lloyd</T>
            </span>
          </div>
          <div style={{ padding: "2.8cqw 3.4cqw 3.4cqw" }}>
            <T s={2.5} weight="semibold">Your quote for the outdoor sockets</T>
            <div className="flex flex-col" style={{ gap: "1.3cqw", marginTop: "2cqw" }}>
              <Bar w="88%" h={1.1} />
              <Bar w="64%" h={1.1} />
            </div>
            <Layer enter="pop" at={0.7} className="!static">
              <span className="mt-[2.6cqw] inline-flex items-center rounded-[1.2cqw] border border-line bg-canvas" style={{ gap: "1.4cqw", padding: "1.6cqw 2cqw" }}>
                <Glyph icon={FileText} hue="coral" />
                <span>
                  <T s={2.1} weight="semibold">Quote Q-1042.pdf</T>
                  <T s={1.7} tone="faint">£398.40</T>
                </span>
              </span>
            </Layer>
          </div>
        </Card>
      </Layer>
      <Layer r={8} y={10} at={1} enter="pop" z={3}>
        <span className="s-drift inline-block">
          <Accent icon={Send} tone="violet" size={10} />
        </span>
      </Layer>
      <Layer r={6} b={8} at={1.5} enter="fade" z={3}>
        <span className="s-toast s-in inline-block" style={at(1.5)}>
          <Chip icon={Check} tone="green" solid>
            Quote sent
          </Chip>
        </span>
      </Layer>
    </Scene>
  );
}

/* ── Lists: jobs, documents ───────────────────────────────────────────────── */

const JOBS: [string, string, Hue, string, Hue][] = [
  ["Outdoor sockets + security lights", "GL", "green", "New", "amber"],
  ["Fault find, tripping RCD", "AP", "coral", "On the way", "coral"],
  ["Data cabling for a studio", "MS", "violet", "Quoted", "violet"],
  ["Emergency lighting periodic", "CD", "amber", "Quoted", "violet"],
  ["Storage heater replacement", "MC", "coral", "Scheduled", "green"],
];

export function JobsListScene({ ratio }: { ratio?: string }) {
  return (
    <Scene label="The jobs list, with a new enquiry arriving at the top" ratio={ratio}>
      <Backdrop hue="violet" x={0} y={30} w={60} h={70} />
      <Layer x={3} y={5} w={94} at={0} z={1}>
        <Card lift>
          <div className="flex items-center justify-between" style={{ padding: "2.8cqw 3.4cqw" }}>
            <T s={2.8} weight="semibold">Jobs</T>
            <div className="flex" style={{ gap: "1.2cqw" }}>
              {[0, 1].map((i) => (
                <span key={i} className="block rounded-full border border-line bg-paper shadow-button" style={{ width: "4.6cqw", height: "4.6cqw" }} />
              ))}
            </div>
          </div>
          {JOBS.map(([title, who, tone, status, hue], i) => (
            <Layer key={title} enter={i === 0 ? "drop" : "fade"} at={i === 0 ? 1.3 : 0.2 + i * 0.1} className="!static">
              <Row className={i === 0 ? "bg-scene-amber-soft" : ""}>
                <div className="min-w-0 flex-1">
                  <T s={2.2} weight="medium" className="truncate">
                    {title}
                  </T>
                </div>
                <Status hue={hue} live={i === 0}>
                  {status}
                </Status>
                <Avatar initials={who} tone={tone} size={4.2} />
              </Row>
            </Layer>
          ))}
        </Card>
      </Layer>
      <Layer r={5} b={3} at={1.7} enter="pop" float={0.4} z={3}>
        <Chip icon={Bell} tone="amber" solid>
          New enquiry
        </Chip>
      </Layer>
    </Scene>
  );
}

/** The document folder: folders as chips, files as tiles, one arriving. */
export function DocumentsScene() {
  const files: { src?: string; icon?: typeof Mail; hue?: Hue }[] = [
    { icon: FileText, hue: "coral" },
    { src: ON_THE_TOOLS },
    { icon: Receipt, hue: "amber" },
    { icon: FileText, hue: "violet" },
    { src: SHEET },
    { icon: ShieldCheck, hue: "green" },
  ];
  return (
    <Scene label="The document folder with certificates, quotes and site photos filed by job">
      <Backdrop hue="amber" x={40} y={40} w={60} h={60} round="full" float={2} />
      <Layer x={3} y={5} w={94} at={0} z={1}>
        <Card lift style={{ padding: "3cqw 3.4cqw" }}>
          <div className="flex" style={{ gap: "1.2cqw" }}>
            {["All", "Certificates", "Site photos"].map((f, i) => (
              <span
                key={f}
                className={i === 0 ? "rounded-full bg-ink font-medium text-paper" : "rounded-full border border-line bg-paper font-medium text-ink"}
                style={{ padding: "1.1cqw 2cqw", fontSize: "2cqw" }}
              >
                {f}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-3" style={{ gap: "2cqw", marginTop: "3cqw" }}>
            {files.map((f, i) => (
              <Layer key={i} enter={i === 5 ? "drop" : "rise"} at={i === 5 ? 1.4 : 0.2 + i * 0.08} className="!static">
                <div className={i === 5 ? "rounded-[1.6cqw] border border-line bg-paper shadow-lift" : "rounded-[1.6cqw] border border-line bg-paper"} style={{ padding: "1.6cqw" }}>
                  {f.src ? (
                    <Photo src={f.src} border={0} className="!shadow-none" ratio="16 / 9" />
                  ) : (
                    <span className={`flex items-center justify-center rounded-[1cqw] ${f.hue === "coral" ? "bg-scene-coral-soft text-scene-coral" : f.hue === "amber" ? "bg-scene-amber-soft text-scene-amber" : f.hue === "violet" ? "bg-scene-violet-soft text-scene-violet" : "bg-scene-green-soft text-scene-green"}`} style={{ aspectRatio: "16 / 9", fontSize: "3.4cqw" }}>
                      {f.icon ? <f.icon className="h-[1em] w-[1em]" /> : null}
                    </span>
                  )}
                  <span className="mt-[1.4cqw] flex flex-col" style={{ gap: "0.9cqw" }}>
                    <Bar w="80%" h={1} tone={i === 5 ? "faint" : "line"} />
                    <Bar w="50%" h={0.9} />
                  </span>
                </div>
              </Layer>
            ))}
          </div>
        </Card>
      </Layer>
      <Layer r={6} b={6} at={1.9} enter="pop" float={0.5} z={3}>
        <Chip icon={Folder} tone="green" solid>
          Filed to the job
        </Chip>
      </Layer>
    </Scene>
  );
}

/* ── SPARK ────────────────────────────────────────────────────────────────── */

/** Ask in plain words; SPARK proposes, you confirm. */
export function SparkScene() {
  return (
    <Scene label="Asking SPARK to move a job, and SPARK waiting for Confirm">
      <Backdrop hue="violet" x={0} y={30} w={70} h={70} round="full" float={2} />
      <Layer x={5} y={8} w={90} at={0} z={1}>
        <Card lift style={{ padding: "3.2cqw" }}>
          <Layer enter="left" at={0.3} className="!static flex items-center justify-end" >
            <span className="rounded-[1.6cqw] bg-ink font-medium text-paper" style={{ padding: "1.8cqw 2.4cqw", fontSize: "2.3cqw" }}>
              Move Gareth&apos;s job to Friday
            </span>
            <Avatar initials="DH" tone="violet" size={4.6} className="ml-[1.4cqw]" />
          </Layer>
          <Layer enter="rise" at={0.9} className="!static">
            <div className="flex items-start" style={{ gap: "1.8cqw", marginTop: "3cqw" }}>
              <Accent icon={Sparkles} tone="violet" size={5.4} />
              <div className="flex-1 rounded-[1.6cqw] border border-line bg-scene-violet-soft" style={{ padding: "2.4cqw" }}>
                <T s={2.1} tone="muted">Outdoor sockets · Gareth Lloyd</T>
                <div className="flex items-center" style={{ gap: "1.4cqw", marginTop: "1.2cqw" }}>
                  <T s={2.6} weight="semibold">Thursday</T>
                  <T s={2.6} tone="violet">→</T>
                  <T s={2.6} weight="semibold">
                    <Typed at={1.4} n={6}>
                      Friday
                    </Typed>
                  </T>
                </div>
                <div className="flex" style={{ gap: "1.2cqw", marginTop: "2.4cqw" }}>
                  <span className="s-press rounded-[1.2cqw] bg-ink font-semibold text-paper" style={{ padding: "1.4cqw 2.4cqw", fontSize: "2.1cqw", ...at(-1.6) }}>
                    Confirm
                  </span>
                  <span className="rounded-[1.2cqw] border border-line bg-paper font-medium text-ink" style={{ padding: "1.4cqw 2.4cqw", fontSize: "2.1cqw" }}>
                    Cancel
                  </span>
                </div>
              </div>
            </div>
          </Layer>
        </Card>
      </Layer>
    </Scene>
  );
}

/* ── Certificates page ────────────────────────────────────────────────────── */

/** Every type follows the real form: the pages, fanned, the front one signed. */
export function CertStackScene() {
  return (
    <Scene label="A Condition Report, an Installation Certificate and a Minor Works certificate, the top one signed" ratio="16 / 11" autoplay>
      <Backdrop hue="green" x={30} y={8} w={62} h={90} round="full" float={2} />
      <Layer x={10} y={10} w={36} rotate={-9} at={0} z={1}>
        <CertificatePage title="Minor Works" hue="amber" />
      </Layer>
      <Layer x={26} y={5} w={36} rotate={-3} at={0.15} z={1}>
        <CertificatePage title="Installation Certificate" hue="violet" />
      </Layer>
      <Layer x={44} y={3} w={38} rotate={4} at={0.3} z={2}>
        <CertificatePage title="Condition Report" sign={1.1} />
      </Layer>
      <Layer x={6} b={8} at={2.2} enter="pop" float={0.4} z={3}>
        <Chip icon={Check} tone="green" solid>
          Ready to send
        </Chip>
      </Layer>
    </Scene>
  );
}

/** A real board, read: each way comes back as a row, one flagged. */
export function BoardReadingScene() {
  const rows: [string, string, string, boolean][] = [
    ["1", "Cooker", "B32", false],
    ["2", "Kitchen sockets", "B32", false],
    ["3", "Downstairs lights", "B6", true],
    ["4", "Shower", "B40", false],
  ];
  return (
    <Scene label="A photo of an electrician testing a board, read into one row per way with one row flagged">
      <Backdrop hue="violet" x={36} y={30} w={64} h={70} round="full" float={2} />
      <Layer x={0} y={4} w={56} at={0} z={1}>
        <Photo src={ON_THE_TOOLS} lift>
          <Scan at={0.5} />
          <Ring x={44} y={30} w={18} h={22} at={1.2} hop tone="violet" />
        </Photo>
      </Layer>
      <Layer r={2} y={22} w={50} at={0.4} z={2}>
        <Card lift>
          <div className="flex items-center" style={{ padding: "2.8cqw 3.2cqw", gap: "1.2cqw" }}>
            <Sparkles className="h-[2.6cqw] w-[2.6cqw] text-scene-violet" />
            <T s={2.3} weight="semibold">One row per way</T>
          </div>
          {rows.map(([n, name, dev, flag], i) => (
            <Layer key={n} enter="left" at={0.8 + i * 0.25} className="!static">
              <Row className={flag ? "bg-scene-amber-soft" : ""}>
                <T s={2} tone="faint" className="w-[2.6cqw]">
                  {n}
                </T>
                <T s={2.1} className="flex-1 truncate">
                  {name}
                </T>
                <T s={2} tone="muted">{dev}</T>
                {flag ? <Warning className="h-[2.8cqw] w-[2.8cqw] text-scene-amber" /> : <Tick size={2.8} />}
              </Row>
            </Layer>
          ))}
        </Card>
      </Layer>
    </Scene>
  );
}

/** The certificates list: issued, drafts, the specialist types with their photos. */
export function CertListScene() {
  const rows: [string, string, "Issued" | "Draft", string | null, Hue][] = [
    ["EICR", "Flat 2, Crescent Ct", "Issued", null, "green"],
    ["EIC", "14 Elm Road", "Draft", null, "violet"],
    ["EV charger", "Rachel Nowak", "Issued", EV, "green"],
    ["Solar PV", "Northern Soles", "Issued", SOLAR, "green"],
    ["Minor Works", "Mint Studio", "Issued", null, "amber"],
  ];
  return (
    <Scene label="The certificates list with EICR, EIC, EV charger, solar PV and Minor Works certificates">
      <Backdrop hue="green" x={50} y={40} w={50} h={60} round="full" float={2} />
      <Layer x={3} y={5} w={94} at={0} z={1}>
        <Card lift>
          <div className="flex items-center justify-between" style={{ padding: "2.8cqw 3.4cqw" }}>
            <T s={2.8} weight="semibold">Certificates</T>
            <span className="s-press inline-flex items-center rounded-[1.2cqw] bg-ink font-semibold text-paper" style={{ gap: "0.8cqw", padding: "1.2cqw 2cqw", fontSize: "2.1cqw", ...at(-1.8) }}>
              <Plus className="h-[1.1em] w-[1.1em]" /> New
            </span>
          </div>
          {rows.map(([type, where, status, photo, hue], i) => (
            <Layer key={type} enter="fade" at={0.2 + i * 0.14} className="!static">
              <Row>
                {photo ? (
                  <span className="relative block shrink-0 overflow-hidden rounded-[1.1cqw]" style={{ width: "5cqw", height: "5cqw" }}>
                    <Photo src={photo} border={0} ratio="1 / 1" className="!shadow-none" />
                  </span>
                ) : (
                  <Glyph icon={ShieldCheck} hue={hue} />
                )}
                <T s={2.3} weight="semibold" className="w-[16cqw]">
                  {type}
                </T>
                <T s={2.1} tone="muted" className="flex-1 truncate">
                  {where}
                </T>
                <Status hue={status === "Draft" ? "amber" : "green"} live={status === "Draft"}>
                  {status}
                </Status>
              </Row>
            </Layer>
          ))}
        </Card>
      </Layer>
    </Scene>
  );
}

/** The compliance tools, each one filled by voice. */
export function ToolsGridScene() {
  const tools: { icon: typeof Mail; name: string; hue: Hue; photo?: string }[] = [
    { icon: FlaskConical, name: "Test results", hue: "violet" },
    { icon: Warning, name: "RAMS", hue: "amber" },
    { icon: Calculator, name: "Calculators", hue: "green" },
    { icon: Bell, name: "Fire alarm", hue: "coral" },
    { icon: Plug, name: "EV charger", hue: "green", photo: EV },
    { icon: Sun, name: "Solar PV", hue: "amber", photo: SOLAR },
  ];
  return (
    <Scene label="The tools catalogue: test results, RAMS, calculators, fire alarm, EV charger and solar PV">
      <Backdrop hue="coral" x={0} y={46} w={60} h={54} round="full" float={2} />
      <Layer x={3} y={6} w={94} at={0} z={1}>
        <div className="grid grid-cols-3" style={{ gap: "2.4cqw" }}>
          {tools.map((t, i) => (
            <Layer key={t.name} enter="rise" at={0.1 + i * 0.09} className="!static" float={i === 5 ? 0.6 : undefined}>
              <Card lift={i === 5} style={{ padding: "2.4cqw" }}>
                {t.photo ? (
                  <Photo src={t.photo} border={0} ratio="16 / 7" className="!shadow-none" />
                ) : (
                  <span className="flex items-center" style={{ aspectRatio: "16 / 7" }}>
                    <Glyph icon={t.icon} hue={t.hue} size={6} />
                  </span>
                )}
                <T s={2.4} weight="semibold" className="mt-[1.8cqw]">
                  {t.name}
                </T>
                <div className="flex flex-col" style={{ gap: "1cqw", marginTop: "1.2cqw" }}>
                  <Bar w="90%" h={1} />
                  <Bar w="60%" h={1} />
                </div>
              </Card>
            </Layer>
          ))}
        </div>
      </Layer>
      <Layer r={6} b={3} at={1.3} enter="pop" float={0.3} z={3}>
        <Chip icon={Mic} tone="violet" solid>
          Fill by voice
        </Chip>
      </Layer>
    </Scene>
  );
}

/** Starting a certificate from the job, on a phone's screen (no phone). */
export function CertPhoneScene() {
  const types: [string, Hue][] = [
    ["EICR", "green"],
    ["EIC", "violet"],
    ["Minor Works", "amber"],
    ["PAT", "coral"],
    ["EV charger", "green"],
  ];
  return (
    <Scene label="Starting a certificate on a phone, linked to the customer's job" ratio="1 / 1">
      <Backdrop hue="amber" x={0} y={30} w={80} h={70} round="full" float={2} />
      <Layer x={13} y={3} w={74} at={0} z={2}>
        <Card lift style={{ padding: "4.4cqw" }}>
          <T s={3.6} weight="semibold">New certificate</T>
          <div className="flex flex-col" style={{ gap: "2cqw", marginTop: "4cqw" }}>
            {types.map(([t, hue], i) => (
              <Layer key={t} enter="left" at={0.2 + i * 0.1} className="!static">
                <span
                  className={i === 0 ? "flex items-center rounded-[1.6cqw] border border-scene-green bg-scene-green-soft" : "flex items-center rounded-[1.6cqw] border border-line bg-paper"}
                  style={{ gap: "2.4cqw", padding: "2.2cqw 2.6cqw" }}
                >
                  <Glyph icon={ShieldCheck} hue={hue} size={5.6} />
                  <T s={3.1} weight={i === 0 ? "semibold" : "medium"} className="flex-1">
                    {t}
                  </T>
                  {i === 0 ? <Tick size={4} /> : <Pending size={4} />}
                </span>
              </Layer>
            ))}
          </div>
        </Card>
      </Layer>
      <Layer x={5} b={3} at={1} enter="pop" float={0.5} z={3}>
        <Chip icon={LinkIcon} tone="coral" solid className="!text-[3cqw]">
          Linked to Alan Pearce
        </Chip>
      </Layer>
    </Scene>
  );
}
