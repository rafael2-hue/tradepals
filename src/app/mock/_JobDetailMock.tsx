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
  MapPin,
} from "@/lib/icons";
import PageHeader from "@/components/dashboard/PageHeader";
import PreviewOverlay from "@/components/dashboard/PreviewOverlay";
import { StatusBadge, PriorityBadge, LabelChip } from "@/components/dashboard/StatusBadge";
import Avatar from "@/components/dashboard/Avatar";

/**
 * MOCK-ONLY redesigned Job detail (WEB-444). Single centre column, NO right rail:
 * everything the old right column held — Properties · Linked · Notes · Activity —
 * now flows down the centre, directly on the one white canvas with bold section
 * headings + spacing (no inner cards, rule #17 — the Tests tab is the reference).
 * Hardcoded mock data; nothing is wired to the backend. Delete after sign-off.
 */

/* ── Static mock data — a realistic UK domestic electrical job ──────────────── */
const JOB = {
  title: "Consumer unit upgrade & full EICR",
  status: { kind: "in_progress" as const, label: "On site", tint: "amber" },
  value: "£1,840.00",
  source: "app job",
  address: "14 Elmwood Avenue, Sheffield S11 8QT",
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
    { tone: "bg-brand-500", title: "Quote accepted by customer", body: "Margaret Whitfield · £1,840.00", when: "15 Jul at 18:41" },
    { tone: "bg-brand-500", title: "Quote sent", body: "Emailed to margaret.whitfield@gmail.com", when: "13 Jul at 12:30" },
    { tone: "bg-faint", title: "Job created from a voice note", when: "13 Jul at 11:58" },
  ],
  attachments: [
    { icon: ImageIcon, name: "existing-board.jpg", meta: "Image · 2.1 MB" },
    { icon: Paperclip, name: "CEF-order-4471.pdf", meta: "Receipt · 84 KB" },
  ],
};

const SECTION = "text-[13px] font-semibold text-ink";
const ADD_BTN =
  "inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink";
const CHIP =
  "inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink";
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

export default function JobDetailMock({ initialOverlay = null }: { initialOverlay?: "quote" | "invoice" | null }) {
  const [overlay, setOverlay] = useState<"quote" | "invoice" | null>(initialOverlay);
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

      {/* One centre column — everything stacks; content scrolls, the frame stays put. */}
      <div className="min-h-0 flex-1 overflow-y-auto pt-5">
        <div className="max-w-3xl space-y-8">
          {/* ── Record head — title · status · value · location ──────────────── */}
          <div className="relative">
            <div className="pr-[196px]">
              <div className="flex items-center gap-3">
                <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-ink">{JOB.title}</h2>
                <StatusBadge kind={JOB.status.kind} label={JOB.status.label} tint={JOB.status.tint} />
                <Star className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[12px] text-faint">Value</span>
                <span className="text-[18px] font-medium text-ink">{JOB.value}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas">
                  Mark complete
                </button>
                <button type="button" className="rounded-full bg-brand-500 px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-600">
                  Send invoice
                </button>
              </div>
            </div>

            {/* Location thumbnail — the retained real feature (WEB-215), mocked as a
                styled placeholder (no map token in the no-auth mock). */}
            <div className="absolute right-0 top-0 hidden sm:block">
              <div className="relative h-[150px] w-[180px] overflow-hidden rounded-xl border border-line bg-canvas shadow-button">
                <div className="flex h-full w-full items-center justify-center bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0.03)_0_10px,transparent_10px_20px)]">
                  <MapPin className="h-6 w-6 text-red-500" />
                </div>
                <div className="absolute inset-x-1 bottom-1 truncate rounded-md bg-paper/95 px-2 py-0.5 text-[10.5px] font-medium text-muted backdrop-blur-sm">
                  {JOB.address}
                </div>
              </div>
            </div>
          </div>

          {/* ── Description ──────────────────────────────────────────────────── */}
          <section>
            <h3 className={SECTION}>Description</h3>
            <p className="mt-2.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted">{JOB.description}</p>
          </section>

          {/* ── Properties (was the right rail's top card) ───────────────────── */}
          <section>
            <h3 className={SECTION}>Properties</h3>
            <dl className="mt-2.5 grid grid-cols-1 gap-x-12 gap-y-0.5 sm:grid-cols-2">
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

          {/* ── Linked (Quote · Invoice · Certificate · Project · attachments) ── */}
          <section>
            <h3 className={SECTION}>Linked</h3>
            <div className="mt-2.5 space-y-3">
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={() => setOverlay("quote")} className={CHIP}>
                  <FileText className="h-4 w-4" strokeWidth={2} /> Quote · {JOB.value}
                </button>
                <button type="button" onClick={() => setOverlay("invoice")} className={CHIP}>
                  <Receipt className="h-4 w-4" strokeWidth={2} /> Invoice · Draft
                </button>
                <span className={CHIP}>
                  <ShieldCheck className="h-4 w-4" strokeWidth={2} /> EICR
                  <span className="text-amber-600">· in progress</span>
                </span>
                <span className={CHIP}>
                  <CraneTower className="h-4 w-4" strokeWidth={2} /> Elmwood refurb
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

              {/* Attachments — Image / PDF / Receipt */}
              <div className="space-y-1.5 pt-1">
                {JOB.attachments.map((a) => (
                  <div key={a.name} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-[13px] text-ink">
                    <a.icon className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                    <span className="min-w-0 truncate font-medium">{a.name}</span>
                    <span className="shrink-0 text-[12px] text-faint">{a.meta}</span>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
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

          {/* ── Notes ────────────────────────────────────────────────────────── */}
          <section>
            <h3 className={SECTION}>Notes</h3>
            <ul className="mt-2.5 space-y-2.5">
              {JOB.notes.map((n, i) => (
                <li key={i} className="rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Avatar name={n.author} size="xs" />
                      <span className="text-[12px] font-medium text-ink">{n.author}</span>
                    </span>
                    <span className="text-[11px] text-faint">{n.when}</span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-muted">{n.body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-col gap-2.5">
              <textarea
                rows={2}
                placeholder="Add a note about this job…"
                className="w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400"
              />
              <div>
                <button type="button" className="rounded-full border border-line bg-paper px-5 py-2.5 text-[13px] font-medium text-ink hover:bg-canvas">
                  Add note
                </button>
              </div>
            </div>
          </section>

          {/* ── Activity ─────────────────────────────────────────────────────── */}
          <section className="pb-4">
            <h3 className={SECTION}>Activity</h3>
            <ol className="mt-3 space-y-4">
              {JOB.activity.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.tone}`} />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink">{e.title}</p>
                    {e.body ? <p className="text-[13px] text-muted">{e.body}</p> : null}
                    <p className="mt-0.5 text-[12px] text-faint">{e.when}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* ── Create-quote / create-invoice overlays (reuse PreviewOverlay, WEB-441) ── */}
      <PreviewOverlay
        open={overlay === "quote"}
        onClose={() => setOverlay(null)}
        title="New quote"
        subtitle="Consumer unit upgrade & full EICR · Margaret Whitfield"
      >
        <QuoteForm onClose={() => setOverlay(null)} />
      </PreviewOverlay>

      <PreviewOverlay
        open={overlay === "invoice"}
        onClose={() => setOverlay(null)}
        title="New invoice"
        subtitle="Consumer unit upgrade & full EICR · Margaret Whitfield"
      >
        <InvoiceForm onClose={() => setOverlay(null)} />
      </PreviewOverlay>
    </div>
  );
}

/* ── Mock create forms (a few realistic fields + a primary action) ──────────── */

const FIELD_LABEL = "mb-1 block text-[12px] font-medium text-faint";
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";

function QuoteForm({ onClose }: { onClose: () => void }) {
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

      {/* Footer actions — modal keeps its footer (rule #4). Create is non-money → onyx. */}
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} className="rounded-md border border-line bg-paper px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          Cancel
        </button>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-md bg-ink px-4 py-1.5 text-[13px] font-medium text-paper hover:bg-ink-700">
          Create quote
        </button>
      </div>
    </div>
  );
}

function InvoiceForm({ onClose }: { onClose: () => void }) {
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

      {/* Footer — sending an invoice is money-moving → blue (rule #2 / #13). */}
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} className="rounded-md border border-line bg-paper px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-button hover:bg-canvas">
          Save draft
        </button>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-md bg-brand-500 px-4 py-1.5 text-[13px] font-medium text-white hover:bg-brand-600">
          Create &amp; send invoice
        </button>
      </div>
    </div>
  );
}
