"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Package, Plus, Trash2, Loader2, Sparkles, ShoppingBag } from "@/lib/icons";
import {
  placeBranchOrder,
  suggestParts,
  getUsualParts,
  getJobOrders,
  nudgeBranchOrder,
  cancelBranchOrder,
  type BranchLink,
  type JobOrder,
} from "@/app/dashboard/branch/actions";
import { ORDER_STATUS, canNudge, collectLabel, itemLine, type OrderItem } from "@/lib/branch-orders";
import { toast } from "@/lib/toast";
import PreviewOverlay from "./PreviewOverlay";
import PartsCatalogue from "./PartsCatalogue";
import { buttonClass } from "./Button";
import { FIELD, FIELD_LABEL, TEXTAREA, ADD_LINE, OverlayFooter } from "./JobDocOverlayKit";

/**
 * Order a job's parts for collection at the electrician's branch (founder, 14 Oct
 * 2026). Shown on the job page only once the account has joined a branch (the QR at
 * the counter). The parts start from the job's quote — or, with none, the AI drafts
 * them from the job — and the AI offers what's commonly forgotten. The order goes to
 * the branch's board (and its email); each step the counter taps comes back here.
 */

type Row = { name: string; qty: string };

const toRows = (items: OrderItem[]): Row[] => items.map((i) => ({ name: i.name, qty: String(i.qty) }));
const toItems = (rows: Row[]): OrderItem[] =>
  rows
    .map((r) => ({ name: r.name.trim(), qty: Number(r.qty.replace(",", ".")) }))
    .filter((r) => r.name)
    .map((r) => ({ name: r.name, qty: Number.isFinite(r.qty) && r.qty > 0 ? r.qty : 1 }));

const OPEN: JobOrder["status"][] = ["sent", "seen", "missing"];
const TONE: Record<string, string> = {
  wait: "text-muted",
  good: "text-emerald-600",
  warn: "text-amber-600",
  done: "text-faint",
};

/** The next sensible collection time in local time: an hour out, on the half hour,
 *  inside the branch's hours (else its next opening). "YYYY-MM-DDTHH:MM". */
function defaultCollect(opensAt: string, closesAt: string, now = new Date()): string {
  const [oh, om] = opensAt.split(":").map(Number);
  const [ch, cm] = closesAt.split(":").map(Number);
  const d = new Date(now.getTime() + 60 * 60 * 1000);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() <= 30 ? 30 : 60);
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins < oh * 60 + om) d.setHours(oh, om, 0, 0);
  else if (mins > ch * 60 + cm - 30) {
    d.setDate(d.getDate() + 1);
    d.setHours(oh, om, 0, 0);
  }
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function JobPartsOrder({
  jobId,
  jobTitle,
  jobDescription,
  parts,
  branches,
  orders: initialOrders,
}: {
  jobId: string;
  jobTitle: string;
  jobDescription: string;
  parts: OrderItem[];
  branches: BranchLink[];
  orders: JobOrder[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [sheet, setSheet] = useState<"order" | "orders" | null>(null);
  const latest = orders.find((o) => o.status !== "cancelled") ?? null;
  const anyOpen = orders.some((o) => OPEN.includes(o.status));

  const refresh = useCallback(async () => {
    try {
      setOrders(await getJobOrders(jobId));
    } catch {
      /* the next tick tries again */
    }
  }, [jobId]);

  // While the branch is working an order, keep its status fresh.
  useEffect(() => {
    if (!anyOpen) return;
    const t = window.setInterval(refresh, 20_000);
    return () => window.clearInterval(t);
  }, [anyOpen, refresh]);

  if (!branches.length && !orders.length) return null;

  return (
    <>
      {latest ? (
        <button type="button" onClick={() => setSheet("orders")} className={buttonClass("utility")}>
          <Package className="h-3.5 w-3.5" />
          Parts: <span className={TONE[ORDER_STATUS[latest.status].tone]}>{ORDER_STATUS[latest.status].label}</span>
        </button>
      ) : (
        <button type="button" onClick={() => setSheet("order")} className={buttonClass("utility")}>
          <Package className="h-3.5 w-3.5" /> Order parts
        </button>
      )}

      {sheet === "orders" ? (
        <OrdersSheet
          orders={orders}
          onClose={() => setSheet(null)}
          onOrderMore={() => setSheet("order")}
          onChanged={refresh}
        />
      ) : null}
      {sheet === "order" && branches.length ? (
        <OrderSheet
          jobId={jobId}
          jobTitle={jobTitle}
          jobDescription={jobDescription}
          parts={parts}
          branches={branches}
          onClose={() => setSheet(null)}
          onPlaced={(o) => {
            setOrders((prev) => [o, ...prev]);
            setSheet("orders");
          }}
        />
      ) : null}
    </>
  );
}

/** The order form. On a job it starts from the quote's parts; from the branch page
 *  (no job) it opens on the parts catalogue. */
export function OrderSheet({
  jobId,
  jobTitle = "",
  jobDescription = "",
  parts = [],
  branches,
  onClose,
  onPlaced,
}: {
  jobId: string | null;
  jobTitle?: string;
  jobDescription?: string;
  parts?: OrderItem[];
  branches: BranchLink[];
  onClose: () => void;
  onPlaced: (o: JobOrder) => void;
}) {
  const [branchId, setBranchId] = useState(branches[0].id);
  const branch = branches.find((b) => b.id === branchId) ?? branches[0];
  // Nothing to go on (no job): no AI pass; it opens on the catalogue instead.
  const hasContext = !!(jobTitle.trim() || jobDescription.trim() || parts.length);
  const [rows, setRows] = useState<Row[]>(() => (parts.length ? toRows(parts) : []));
  const [browsing, setBrowsing] = useState(!hasContext);
  const [usual, setUsual] = useState<OrderItem[]>([]);
  // Once they've added or edited a line, the AI's draft no longer replaces the list.
  const touched = useRef(false);
  const [extras, setExtras] = useState<OrderItem[]>([]);
  const [thinking, setThinking] = useState(false);
  const [asap, setAsap] = useState(false);
  const [when, setWhen] = useState(() => defaultCollect(branch.opensAt, branch.closesAt));
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);

  // One AI pass on open: draft the list when the quote has none, else suggest what's
  // usually forgotten. Quiet if it can't.
  useEffect(() => {
    if (asked.current || !hasContext) return;
    asked.current = true;
    setThinking(true);
    suggestParts({ title: jobTitle, description: jobDescription, items: parts })
      .then((s) => {
        if (!parts.length && !touched.current) setRows(s.length ? toRows(s) : [{ name: "", qty: "1" }]);
        else setExtras(s);
      })
      .catch(() => {
        if (!parts.length && !touched.current) setRows([{ name: "", qty: "1" }]);
      })
      .finally(() => setThinking(false));
  }, [jobTitle, jobDescription, parts, hasContext]);

  // What they order most, for the catalogue's "Your usual". Asked for once, quietly.
  const askedUsual = useRef(false);
  useEffect(() => {
    if (!browsing || askedUsual.current) return;
    askedUsual.current = true;
    getUsualParts()
      .then(setUsual)
      .catch(() => {});
  }, [browsing]);

  const setRow = (i: number, patch: Partial<Row>) => {
    touched.current = true;
    setRows((prev) => prev.map((r, x) => (x === i ? { ...r, ...patch } : r)));
  };
  // From the catalogue: a line already in the order gets the extra quantity.
  const addPart = (item: OrderItem) => {
    touched.current = true;
    setRows((prev) => {
      const kept = prev.filter((r) => r.name.trim());
      const at = kept.findIndex((r) => r.name.trim().toLowerCase() === item.name.toLowerCase());
      if (at < 0) return [...kept, { name: item.name, qty: String(item.qty) }];
      const had = Number(kept[at].qty.replace(",", ".")) || 0;
      return kept.map((r, x) => (x === at ? { ...r, qty: String(Math.round((had + item.qty) * 100) / 100) } : r));
    });
  };
  const items = toItems(rows);

  async function send() {
    if (busy) return;
    if (!items.length) {
      toast.error("Add at least one part.");
      return;
    }
    setBusy(true);
    try {
      const res = await placeBranchOrder({
        jobId,
        branchId: branch.id,
        items,
        collectAt: asap ? null : new Date(when).toISOString(),
        note: noteOpen ? note : "",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Sent to ${branch.name} · order ${res.order.ref}`);
      onPlaced(res.order);
    } catch {
      toast.error("Couldn't send the order. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PreviewOverlay
      open
      onClose={busy ? () => {} : onClose}
      title={browsing ? branch.name : "Order parts"}
      subtitle={browsing ? "Parts for collection" : `For collection at ${branch.name}`}
    >
      {browsing ? (
        <div className="bg-paper">
          <PartsCatalogue lines={items} usual={usual} onAdd={addPart} onDone={() => setBrowsing(false)} />
        </div>
      ) : (
        <div className="bg-paper">
          <div className="space-y-6 p-5">
            {branches.length > 1 ? (
              <label className="block">
                <span className={FIELD_LABEL}>Branch</span>
                <select className={FIELD} value={branchId} onChange={(e) => setBranchId(e.target.value)} disabled={busy}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink">Parts</p>
              {thinking && !rows.length ? (
                <p className="flex items-center gap-2 py-2 text-[13px] text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Working out the parts for this job…
                </p>
              ) : null}
              <div className="space-y-2">
                {rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-[64px_1fr_38px] gap-2">
                    <input
                      className={`${FIELD} text-right tabular-nums`}
                      value={r.qty}
                      inputMode="decimal"
                      aria-label="Quantity"
                      disabled={busy}
                      onChange={(e) => setRow(i, { qty: e.target.value.replace(/[^0-9.,]/g, "") })}
                    />
                    <input
                      className={FIELD}
                      value={r.name}
                      placeholder="e.g. 32A RCBO"
                      aria-label="Part"
                      disabled={busy}
                      onChange={(e) => setRow(i, { name: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        touched.current = true;
                        setRows((prev) => prev.filter((_, x) => x !== i));
                      }}
                      disabled={busy}
                      aria-label="Remove part"
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-full text-faint transition-colors hover:bg-ink/5 hover:text-red-600 active:bg-ink/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-5">
                <button type="button" onClick={() => setBrowsing(true)} disabled={busy} className={ADD_LINE}>
                  <ShoppingBag className="h-3.5 w-3.5" /> Browse parts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    touched.current = true;
                    setRows((prev) => [...prev, { name: "", qty: "1" }]);
                  }}
                  disabled={busy}
                  className={ADD_LINE}
                >
                  <Plus className="h-3.5 w-3.5" /> Type a part
                </button>
              </div>

              {extras.length ? (
                <div className="mt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] text-faint">
                    <Sparkles className="h-3.5 w-3.5" /> Often needed too
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {extras.map((x) => (
                      <button
                        key={x.name}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRows((prev) => [...prev, { name: x.name, qty: String(x.qty) }]);
                          setExtras((prev) => prev.filter((e) => e.name !== x.name));
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-[12.5px] text-ink transition-colors hover:bg-ink/5"
                      >
                        <Plus className="h-3 w-3 text-faint" /> {itemLine(x)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink">Collect</p>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { on: !asap, label: "At a time" },
                  { on: asap, label: "As soon as possible" },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => setAsap(o.label !== "At a time")}
                    disabled={busy}
                    className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${
                      o.on ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {!asap ? (
                <input
                  type="datetime-local"
                  className={`${FIELD} mt-2 max-w-[260px]`}
                  value={when}
                  disabled={busy}
                  onChange={(e) => setWhen(e.target.value)}
                  aria-label="Collection time"
                />
              ) : null}
              <p className="mt-1.5 text-[12px] text-faint">
                {branch.name} is open {branch.opensAt}–{branch.closesAt}.
              </p>
            </div>

            {noteOpen ? (
              <label className="block">
                <span className={FIELD_LABEL}>Note for the counter</span>
                <textarea className={TEXTAREA} rows={2} value={note} maxLength={500} disabled={busy} onChange={(e) => setNote(e.target.value)} />
              </label>
            ) : (
              <button type="button" onClick={() => setNoteOpen(true)} disabled={busy} className={`${ADD_LINE} mt-0`}>
                <Plus className="h-3.5 w-3.5" /> Add a note
              </button>
            )}
          </div>
          <OverlayFooter>
            <span className="mr-auto text-[12px] text-faint">
              {items.length} {items.length === 1 ? "part" : "parts"}
              {branch.tradeAccount ? ` · account ${branch.tradeAccount}` : ""}
            </span>
            <button type="button" onClick={send} disabled={busy || !items.length} className={buttonClass("primary")}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Order for collection
            </button>
          </OverlayFooter>
        </div>
      )}
    </PreviewOverlay>
  );
}

function OrdersSheet({
  orders,
  onClose,
  onOrderMore,
  onChanged,
}: {
  orders: JobOrder[];
  onClose: () => void;
  onOrderMore: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <PreviewOverlay open onClose={onClose} title="Parts for this job" subtitle="Collection orders and where they're up to">
      <div className="bg-paper">
        <OrderCards orders={orders} onChanged={onChanged} />
        <OverlayFooter>
          <Link href="/dashboard/branch" className="mr-auto text-[12px] text-faint hover:text-ink">
            Your branch
          </Link>
          <button type="button" onClick={onOrderMore} className={buttonClass("primary")}>
            <Package className="h-3.5 w-3.5" /> Order more parts
          </button>
        </OverlayFooter>
      </div>
    </PreviewOverlay>
  );
}

/** Orders and where each is up to, with Nudge / Call / Cancel. In the job's sheet they
 *  sit between dividers; on the branch page (`plain`) they sit straight on the canvas,
 *  and the branch is only named when there's more than one (`showBranch`). */
export function OrderCards({
  orders,
  onChanged,
  plain = false,
  showBranch = true,
}: {
  orders: JobOrder[];
  onChanged: () => Promise<void> | void;
  plain?: boolean;
  showBranch?: boolean;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  async function act(id: string, fn: () => Promise<{ error: string | null }>, done: string) {
    if (busy) return;
    setBusy(id);
    try {
      const r = await fn();
      if (r.error) toast.error(r.error);
      else toast.success(done);
      await onChanged();
    } catch {
      toast.error("Couldn't reach TradePals. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={plain ? "space-y-8" : "divide-y divide-line"}>
      {orders.map((o) => {
        const meta = ORDER_STATUS[o.status];
        const closed = o.status === "collected" || o.status === "cancelled";
        return (
          <div key={o.id} className={`space-y-3 ${plain ? "" : "p-5"} ${closed ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[15px] font-semibold text-ink">
                {showBranch ? o.branchName : "Order"} <span className="ml-1 text-[13px] font-medium text-faint">{o.ref}</span>
              </p>
              <p className={`text-[13px] font-medium ${TONE[meta.tone]}`}>{meta.label}</p>
            </div>
            <p className="text-[13px] text-muted">
              Collect {collectLabel(o.collectAt).replace(/^(Today|Tomorrow|As soon)/, (m) => m.toLowerCase())}
            </p>
            {o.status === "missing" && o.branchNote ? (
              <p className="rounded-lg bg-canvas px-3 py-2 text-[13px] text-ink">{o.branchNote}</p>
            ) : null}
            <ul className="space-y-1 text-[13px] text-ink">
              {o.items.map((i, x) => (
                <li key={x}>{itemLine(i)}</li>
              ))}
            </ul>
            {!closed ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canNudge({ status: o.status, created_at: o.createdAt, nudged_at: o.nudgedAt }) ? (
                  <button
                    type="button"
                    onClick={() => act(o.id, () => nudgeBranchOrder(o.id), `Nudged ${o.branchName}`)}
                    disabled={!!busy}
                    className={buttonClass("utility")}
                  >
                    {busy === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Not seen yet? Nudge the branch
                  </button>
                ) : null}
                {o.branchPhone ? (
                  <a href={`tel:${o.branchPhone.replace(/[^\d+]/g, "")}`} className={buttonClass("utility")}>
                    Call {o.branchPhone}
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Cancel order ${o.ref}?`)) void act(o.id, () => cancelBranchOrder(o.id), `Order ${o.ref} cancelled`);
                  }}
                  disabled={!!busy}
                  className={`${buttonClass("utility")} text-red-600 hover:bg-red-50`}
                >
                  Cancel order
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
