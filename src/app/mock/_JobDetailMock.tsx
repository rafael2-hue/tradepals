"use client";

import { useState } from "react";
import {
  Star,
  Plus,
  Filter,
  SlidersHorizontal,
  FileText,
  Receipt,
  ShieldCheck,
  CraneTower,
  Image as ImageIcon,
  Paperclip,
  ChevronDown,
  Share2,
  Mic,
} from "@/lib/icons";
import PageHeader from "@/components/dashboard/PageHeader";
import PreviewOverlay from "@/components/dashboard/PreviewOverlay";
import { StatusBadge, PriorityBadge, LabelChip } from "@/components/dashboard/StatusBadge";
import Avatar from "@/components/dashboard/Avatar";
import { buttonClass } from "@/components/dashboard/Button";

/**
 * MOCK-ONLY redesigned Job detail (WEB-444, v2 after founder feedback).
 *
 * v1 stacked the whole record into one endless scroll and was rejected. v2 keeps
 * what the founder kept — NO right-hand column, NO inner card around the content
 * (rule #17: everything sits directly on the one canvas) — and takes its structure
 * from the job detail that is live today: the record head (title · status · value ·
 * actions · map) followed by the real tab row (Overview · Quote · Invoice ·
 * Certificate · Photos · Activity, mirroring <JobTabs>). The old right-column
 * content is folded INTO the tabs: Properties · Linked · description · Notes live
 * in Overview; Activity is its own tab.
 *
 * Hardcoded mock data; nothing is wired to the backend. Delete after sign-off.
 */

/* ── Static mock data — a realistic UK domestic electrical job ──────────────── */
const JOB = {
  title: "Consumer unit upgrade & full EICR",
  status: { kind: "in_progress" as const, label: "On site", tint: "amber" },
  value: "£1,840.00",
  source: "app job",
  address: "14 Elmwood Avenue, Sheffield S11 8QT",
  lat: 53.3565,
  lng: -1.5063,
  description:
    "Replace the existing Wylex rewireable board with an 18th-edition dual-RCD consumer unit (10-way). Full periodic inspection & test of the installation (EICR) alongside — property is a 1930s semi, last certificate lapsed in 2018. Client has flagged an intermittent trip on the upstairs ring.",
  properties: {
    priority: "high" as const,
    targetDate: "22 Jul 2026",
    scheduled: "18 Jul 2026, 09:00",
    duration: "6 hr",
    repeat: "Does not repeat",
    assignee: "James Okafor (you)",
    customer: "Margaret Whitfield",
    labels: ["Domestic", "Rewire"],
  },
  notes: [
    {
      author: "James Okafor",
      when: "15 Jul, 16:24",
      body: "Isolator location confirmed with client — meter is in the hallway cupboard, easy access. Parking on the drive.",
    },
    {
      author: "Priya Shah",
      when: "14 Jul, 09:10",
      body: "Ordered the 10-way board and 2× 63A RCDs from CEF, arriving Thursday. Materials on the quote already.",
    },
  ],
  activity: [
    { tone: "bg-amber-600", title: "Status changed to On site", when: "18 Jul at 09:04" },
    { tone: "bg-green-600", title: "Quote accepted by customer", body: "Margaret Whitfield · £1,840.00", when: "15 Jul at 18:41" },
    { tone: "bg-zinc-400", title: "Quote sent", body: "Emailed to margaret.whitfield@gmail.com", when: "13 Jul at 12:30" },
    { tone: "bg-zinc-400", title: "Job created from a voice note", when: "13 Jul at 11:58" },
  ],
  attachments: [
    { icon: ImageIcon, name: "existing-board.jpg", meta: "Image · 2.1 MB" },
    { icon: Paperclip, name: "CEF-order-4471.pdf", meta: "Receipt · 84 KB" },
  ],
  quoteLines: [
    { desc: "Supply & fit 10-way dual-RCD consumer unit", hrs: "5h", amt: "£425.00" },
    { desc: "Periodic inspection & test (EICR)", hrs: "3h", amt: "£285.00" },
    { desc: "Remedial works — upstairs ring final circuit", hrs: "2h", amt: "£180.00" },
  ],
  quoteMaterials: [
    { name: "Hager 10-way dual-RCD board", qty: "×1", amt: "£186.00" },
    { name: "63A RCD (type A)", qty: "×2", amt: "£74.00" },
    { name: "6mm² tails & earthing upgrade", qty: "×1", amt: "£58.00" },
  ],
} as const;

/* Real Mapbox static thumbnail — same helper as the live page (WEB-215), so the
   record head's map reads exactly as it does in the app. */
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
const MAP_URL =
  `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/` +
  `pin-l+ff0000(${JOB.lng},${JOB.lat})/${JOB.lng},${JOB.lat},14,0/360x300@2x` +
  `?access_token=${MAPBOX_TOKEN}`;

const TABS = ["Overview", "Quote", "Invoice", "Certificate", "Photos", "Activity"] as const;
type Tab = (typeof TABS)[number];

const SECTION = "text-[13px] font-semibold text-ink";
const ADD_BTN = "inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink";
const ROUND =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink";

function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-3">
      <dt className="w-28 shrink-0 text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

function Money({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 tabular-nums font-medium text-ink">{children}</span>;
}

export default function JobDetailMock({ initialOverlay = null }: { initialOverlay?: "quote" | "invoice" | null }) {
  const [overlay, setOverlay] = useState<"quote" | "invoice" | null>(initialOverlay);
  const [active, setActive] = useState<Tab>("Overview");
  const p = JOB.properties;

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <PageHeader
        breadcrumb={[{ label: "Workspace" }, { label: "Jobs", href: "/dashboard/jobs" }, { label: JOB.title }]}
        title={JOB.title}
        titleAccessory={<span className="text-[13px] capitalize text-faint">{JOB.source}</span>}
        actions={
          <>
            <span className={ROUND} title="Create">
              <Plus className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className={ROUND} title="Filter">
              <Filter className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className={ROUND} title="Display">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
            </span>
          </>
        }
      />

      {/* One column, directly on the canvas — no inner card, no right rail. */}
      <div className="min-h-0 flex-1 overflow-y-auto pt-5">
        {/* ── Record head — title · status · value · actions · map (as live) ──── */}
        <div className="relative min-h-[154px]">
          <div className="space-y-3.5 pr-[200px]">
            <div className="flex items-center gap-3">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{JOB.title}</h2>
              <StatusBadge kind={JOB.status.kind} label={JOB.status.label} tint={JOB.status.tint} />
              <Star className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12px] text-faint">Value</span>
              <span className="text-[18px] font-medium text-ink">{JOB.value}</span>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass("money")}>
                  Send invoice
                </button>
                <button type="button" className={buttonClass("utility")}>
                  Mark complete
                </button>
                <button type="button" className={buttonClass("utility")}>
                  <Share2 className="h-3.5 w-3.5 text-muted" /> Refer
                </button>
              </div>
              <p className="mt-2 text-[12px] text-faint">Marking complete sends the customer&apos;s invoice.</p>
            </div>
          </div>

          {/* Location thumbnail — the live map (WEB-215), top-right of the head. */}
          <div className="absolute right-0 top-0 hidden sm:block">
            <div className="relative h-[150px] w-[180px] overflow-hidden rounded-xl border border-line shadow-button">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MAP_URL} alt={`Map of ${JOB.address}`} className="h-full w-full object-cover" />
              <div className="absolute bottom-1 left-1 flex gap-1">
                <span className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm">
                  Google
                </span>
                <span className="rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm">
                  Apple
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── The tab row — same markup/tokens as the live <JobTabs> ─────────── */}
        <div className="mt-5">
          <div role="tablist" aria-label="Job sections" className="flex gap-0.5 overflow-x-auto border-b border-line">
            {TABS.map((t) => {
              const on = active === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(t)}
                  className={`-mb-px shrink-0 border-b-2 px-3 py-[7px] text-[13px] font-medium transition-colors ${
                    on ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          <div className="mt-5 pb-6">
            {active === "Overview" ? <Overview onOpen={setOverlay} /> : null}
            {active === "Quote" ? <QuoteTab /> : null}
            {active === "Invoice" ? <InvoiceTab /> : null}
            {active === "Certificate" ? <CertificateTab /> : null}
            {active === "Photos" ? <PhotosTab /> : null}
            {active === "Activity" ? <ActivityTab /> : null}
          </div>
        </div>
      </div>

      {/* ── Create-quote / create-invoice overlays (PreviewOverlay, WEB-441) ─── */}
      <PreviewOverlay
        open={overlay === "quote"}
        onClose={() => setOverlay(null)}
        title="New quote"
        subtitle="Consumer unit upgrade & full EICR · Margaret Whitfield"
      >
        <QuoteForm />
      </PreviewOverlay>

      <PreviewOverlay
        open={overlay === "invoice"}
        onClose={() => setOverlay(null)}
        title="New invoice"
        subtitle="Consumer unit upgrade & full EICR · Margaret Whitfield"
      >
        <InvoiceForm />
      </PreviewOverlay>
    </div>
  );

  /* ── Overview — the old right column, folded in: Properties · description ·
       Linked · Notes. Wide grid so it reads in one screen, not an endless scroll. */
  function Overview({ onOpen }: { onOpen: (o: "quote" | "invoice") => void }) {
    return (
      <div className="space-y-7">
        <section>
          <h3 className={SECTION}>Properties</h3>
          <dl className="mt-2.5 grid grid-cols-1 gap-x-12 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">
            <PropRow label="Status">
              <StatusBadge kind={JOB.status.kind} label={JOB.status.label} tint={JOB.status.tint} size="sm" />
            </PropRow>
            <PropRow label="Priority">
              <PriorityBadge level={p.priority} size="sm" />
            </PropRow>
            <PropRow label="Target date">{p.targetDate}</PropRow>
            <PropRow label="Scheduled">{p.scheduled}</PropRow>
            <PropRow label="Duration">{p.duration}</PropRow>
            <PropRow label="Repeat">
              <span className="text-faint">{p.repeat}</span>
            </PropRow>
            <PropRow label="Assignee">
              <span className="flex items-center gap-1.5">
                <Avatar name={p.assignee} size="xs" />
                {p.assignee}
              </span>
            </PropRow>
            <PropRow label="Customer">{p.customer}</PropRow>
            <PropRow label="Labels">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {p.labels.map((l) => (
                  <LabelChip key={l} name={l} size="sm" />
                ))}
              </span>
            </PropRow>
          </dl>
        </section>

        <section>
          <h3 className={SECTION}>Job description</h3>
          <p className="mt-2.5 max-w-[95ch] whitespace-pre-wrap text-[13px] leading-relaxed text-muted">
            {JOB.description}
          </p>
        </section>

        <section>
          <h3 className={SECTION}>Linked</h3>
          <div className="mt-2.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => onOpen("quote")} className={buttonClass("utility")}>
                <FileText className="h-3.5 w-3.5 text-muted" strokeWidth={2} /> Quote · {JOB.value}
              </button>
              <button type="button" onClick={() => onOpen("invoice")} className={buttonClass("utility")}>
                <Receipt className="h-3.5 w-3.5 text-muted" strokeWidth={2} /> Invoice · Draft
              </button>
              <span className={buttonClass("utility")}>
                <ShieldCheck className="h-3.5 w-3.5 text-muted" strokeWidth={2} /> EICR
                <span className="text-amber-600">· in progress</span>
              </span>
              <span className={buttonClass("utility")}>
                <CraneTower className="h-3.5 w-3.5 text-muted" strokeWidth={2} /> Elmwood refurb
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className={ADD_BTN}>
                <Plus className="h-3.5 w-3.5" /> Add Certificate <ChevronDown className="h-3.5 w-3.5" />
              </span>
              <span className={ADD_BTN}>
                <Plus className="h-3.5 w-3.5" /> Add Project <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="space-y-1 pt-0.5">
              {JOB.attachments.map((a) => (
                <div key={a.name} className="flex items-center gap-2.5 py-1 text-[13px] text-ink">
                  <a.icon className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                  <span className="min-w-0 truncate font-medium">{a.name}</span>
                  <span className="shrink-0 text-[12px] text-faint">{a.meta}</span>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1.5">
                <span className={ADD_BTN}>
                  <Plus className="h-3.5 w-3.5" /> Add image
                </span>
                <span className={ADD_BTN}>
                  <Plus className="h-3.5 w-3.5" /> Add PDF
                </span>
                <span className={ADD_BTN}>
                  <Plus className="h-3.5 w-3.5" /> Add receipt
                </span>
              </div>
            </div>
          </div>
        </section>

        <section>
          <h3 className={SECTION}>Notes</h3>
          <ul className="mt-2.5 max-w-[95ch] space-y-3">
            {JOB.notes.map((n, i) => (
              <li key={i}>
                <div className="flex items-center gap-2">
                  <Avatar name={n.author} size="xs" />
                  <span className="text-[12px] font-medium text-ink">{n.author}</span>
                  <span className="text-[11px] text-faint">{n.when}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[13px] text-muted">{n.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3.5 max-w-[95ch]">
            <textarea
              rows={2}
              placeholder="Add a note about this job…"
              className="w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400 focus:bg-paper"
            />
            <button type="button" className={`${buttonClass("utility")} mt-2`}>
              Add note
            </button>
          </div>
        </section>
      </div>
    );
  }
}

/* ── The other tabs (flat on the canvas, no inner cards) ────────────────────── */

function QuoteTab() {
  return (
    <div className="max-w-[95ch] space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className={SECTION}>Quote</h3>
          <p className="mt-0.5 text-[11.5px] text-muted">Accepted · created 13 Jul 2026</p>
        </div>
        <StatusBadge kind="done" label="Accepted" size="sm" />
      </div>

      <div>
        <p className="mb-1 text-[11.5px] font-medium text-faint">Labour</p>
        {JOB.quoteLines.map((li) => (
          <div key={li.desc} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
            <span className="min-w-0 truncate text-ink">{li.desc}</span>
            <span className="flex shrink-0 items-center gap-4">
              <span className="text-faint">{li.hrs}</span>
              <Money>{li.amt}</Money>
            </span>
          </div>
        ))}
      </div>

      <div>
        <p className="mb-1 text-[11.5px] font-medium text-faint">Materials</p>
        {JOB.quoteMaterials.map((m) => (
          <div key={m.name} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
            <span className="min-w-0 truncate text-ink">{m.name}</span>
            <span className="flex shrink-0 items-center gap-4">
              <span className="text-faint">{m.qty}</span>
              <Money>{m.amt}</Money>
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
        <span>Total</span>
        <span className="tabular-nums">{JOB.value}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={buttonClass("utility")}>Open full quote</span>
        <span className={buttonClass("utility")}>View PDF</span>
      </div>
    </div>
  );
}

function InvoiceTab() {
  return (
    <div className="max-w-[95ch] space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className={SECTION}>Invoice</h3>
          <p className="mt-0.5 text-[11.5px] text-muted">Draft · not sent yet</p>
        </div>
        <StatusBadge kind="todo" label="Draft" size="sm" />
      </div>

      <div className="flex items-baseline justify-between">
        <span className="text-[13px] text-faint">Amount due</span>
        <span className="text-[22px] font-semibold tracking-[-0.02em] text-brand-600 tabular-nums">{JOB.value}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={buttonClass("money")}>Send invoice</span>
        <span className={buttonClass("utility")}>Download PDF</span>
      </div>
    </div>
  );
}

function CertificateTab() {
  return (
    <div className="max-w-[95ch] space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className={SECTION}>EICR · Certificate</h3>
          <p className="mt-0.5 text-[11.5px] text-muted">Electrical Installation Condition Report</p>
        </div>
        <StatusBadge kind="in_progress" label="In progress" size="sm" />
      </div>
      <div>
        <p className="text-[11.5px] font-medium text-faint">Outstanding before issue</p>
        <p className="mt-1 text-[13px] text-muted">
          In progress — testing schedule and client sign-off still to complete.
        </p>
      </div>
      <span className={buttonClass("utility")}>Open certificate</span>
    </div>
  );
}

function PhotosTab() {
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2.5 text-[11.5px] font-medium text-faint">Site photos · 3</p>
        <div className="grid max-w-3xl grid-cols-3 gap-3">
          {["Existing board", "Meter position", "Upstairs ring"].map((c) => (
            <div key={c} className="overflow-hidden rounded-xl border border-line bg-canvas">
              <div className="flex aspect-[4/3] items-center justify-center bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0.03)_0_10px,transparent_10px_20px)]">
                <ImageIcon className="h-5 w-5 text-faint" />
              </div>
              <p className="truncate px-2.5 py-1.5 text-[12px] text-muted">{c}</p>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2.5 text-[11.5px] font-medium text-faint">Proof of work</p>
        <p className="text-[13px] text-faint">No proof-of-work entries captured on this job yet.</p>
      </div>
    </div>
  );
}

function ActivityTab() {
  return (
    <ol className="max-w-[95ch] space-y-4">
      {JOB.activity.map((e, i) => (
        <li key={i} className="flex gap-3">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.tone}`} />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">{e.title}</p>
            {"body" in e && e.body ? <p className="text-[13px] text-muted">{e.body}</p> : null}
            <p className="mt-0.5 text-[12px] text-faint">{e.when}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ── Mock create forms ──────────────────────────────────────────────────────── */

const FIELD_LABEL = "mb-1 block text-[12px] font-medium text-faint";
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
/** Voice-fill mic — utility style, square. The electrician taps it, speaks, and AI
 *  fills the whole quote/invoice. Sits with the actions at the bottom, not by the ×. */
const MIC_BTN =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-ink shadow-button transition-colors hover:bg-canvas";

function QuoteForm() {
  return (
    <div className="bg-paper">
      <div className="space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={FIELD_LABEL}>Customer</label>
            <input className={FIELD} defaultValue="Margaret Whitfield" />
          </div>
          <div>
            <label className={FIELD_LABEL}>Quote reference</label>
            <input className={FIELD} defaultValue="Q-2026-0148" />
          </div>
        </div>

        <div>
          <label className={FIELD_LABEL}>Job summary</label>
          <input className={FIELD} defaultValue="Consumer unit upgrade & full EICR — 14 Elmwood Avenue" />
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Line items</p>
          <div className="space-y-2">
            {[
              { desc: "Supply & fit 10-way dual-RCD consumer unit", hrs: "5", amt: "425.00" },
              { desc: "Periodic inspection & test (EICR)", hrs: "3", amt: "285.00" },
            ].map((li, i) => (
              <div key={i} className="grid grid-cols-[1fr_64px_96px] gap-2">
                <input className={FIELD} defaultValue={li.desc} />
                <input className={FIELD} defaultValue={li.hrs} />
                <input className={`${FIELD} text-right tabular-nums`} defaultValue={li.amt} />
              </div>
            ))}
          </div>
          <button type="button" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add line item
          </button>
        </div>

        <div>
          <label className={FIELD_LABEL}>Notes for the customer</label>
          <textarea
            rows={2}
            className="w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
            defaultValue="Includes all materials, testing and the digital EICR certificate. Valid for 30 days."
          />
        </div>

        <div className="flex items-center justify-between border-t border-line pt-3 text-[13px]">
          <span className="text-faint">Total estimate</span>
          <span className="text-[16px] font-semibold text-ink tabular-nums">£1,840.00</span>
        </div>
      </div>

      {/* Footer — exactly three controls: voice-fill mic + Create + Send.
          Neither is money-moving (a quote isn't a payment) → both onyx (#2/#13). */}
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" className={MIC_BTN} title="Fill this quote by voice" aria-label="Fill this quote by voice">
          <Mic className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button type="button" className={buttonClass("primary")}>
          Create quote
        </button>
        <button type="button" className={buttonClass("primary")}>
          Send quote
        </button>
      </div>
    </div>
  );
}

function InvoiceForm() {
  return (
    <div className="bg-paper">
      <div className="space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={FIELD_LABEL}>Bill to</label>
            <input className={FIELD} defaultValue="Margaret Whitfield" />
          </div>
          <div>
            <label className={FIELD_LABEL}>Invoice number</label>
            <input className={FIELD} defaultValue="INV-2026-0093" />
          </div>
          <div>
            <label className={FIELD_LABEL}>Issue date</label>
            <input className={FIELD} defaultValue="18 Jul 2026" />
          </div>
          <div>
            <label className={FIELD_LABEL}>Due date</label>
            <input className={FIELD} defaultValue="01 Aug 2026" />
          </div>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Items</p>
          <div className="space-y-2">
            {[
              { desc: "Consumer unit upgrade (labour & materials)", amt: "1,555.00" },
              { desc: "Periodic inspection & test (EICR)", amt: "285.00" },
            ].map((li, i) => (
              <div key={i} className="grid grid-cols-[1fr_120px] gap-2">
                <input className={FIELD} defaultValue={li.desc} />
                <input className={`${FIELD} text-right tabular-nums`} defaultValue={li.amt} />
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className={FIELD_LABEL}>Payment terms</label>
          <input className={FIELD} defaultValue="Bank transfer or card · 14 days" />
        </div>

        {/* Amount due — the money figure, in the blue money accent (rule #2). */}
        <div className="flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-[13px] text-faint">Amount due</span>
          <span className="text-[22px] font-semibold tracking-[-0.02em] text-brand-600 tabular-nums">£1,840.00</span>
        </div>
      </div>

      {/* Footer — voice-fill mic + Create invoice (onyx, no money moves yet) +
          Send invoice (blue — the money-moving action, rule #2). */}
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" className={MIC_BTN} title="Fill this invoice by voice" aria-label="Fill this invoice by voice">
          <Mic className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button type="button" className={buttonClass("primary")}>
          Create invoice
        </button>
        <button type="button" className={buttonClass("money")}>
          Send invoice
        </button>
      </div>
    </div>
  );
}
