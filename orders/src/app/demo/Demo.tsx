"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Calendar, Check, Spinner } from "@/components/icons";
import { BUTTON } from "@/components/ui";
import { buildCatalogue, formatPrice, type Catalogue } from "@/lib/catalogue";
import { DEMO, HANDOFF_KEY, invoiceFromCatalogue, type DemoInvoice, type Handoff } from "@/lib/demo";
import { currencyOf, importRows } from "@/lib/import/heuristic";
import { readText } from "@/lib/import/read";
import type { Branch, OrderConfirmation } from "@/lib/orders";
import { SAMPLES } from "@/lib/samples";

/**
 * The 15-minute demo's two minutes (the model: "Paid invoice → instant order triggered →
 * branch order confirmation API response"). A contractor's invoice, as their invoicing
 * software has it; the customer pays; the real API turns it into a branch order; the
 * steps play out, with the request, response and webhook beside them.
 */

type Setup = { id: string; wholesaler: string; branches: Branch[]; branch: string; catalogue: Catalogue; invoice: DemoInvoice };

type Run =
  | { phase: "idle" }
  | { phase: "paying" }
  | { phase: "done"; order: OrderConfirmation; paidAt: string; shown: number }
  | { phase: "error"; message: string };

type Tab = "request" | "response" | "webhook";

const VAT = 0.2;

const REASON: Record<OrderConfirmation["to_check"][number]["reason"], string> = {
  not_in_catalogue: "not in the catalogue",
  unclear: "more than one product fits",
  size_or_colour: "size or colour not given",
};

async function loadSample(id: string): Promise<Setup> {
  const s = SAMPLES.find((x) => x.id === id) ?? SAMPLES[0];
  const res = await fetch(s.file);
  const src = readText(await res.text());
  if (src.kind !== "sheets") throw new Error("The sample couldn't be read.");
  const rows = src.sheets[0].rows;
  const catalogue = buildCatalogue(importRows(rows, s.label).products, currencyOf(rows));
  const d = DEMO[s.id];
  return { id: s.id, wholesaler: s.name, branches: d.branches, branch: d.branch, catalogue, invoice: d.invoice };
}

function loadHandoff(): Setup | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const h = JSON.parse(raw) as Handoff;
    if (!h.catalogue?.products?.length) return null;
    return {
      id: "yours",
      wholesaler: h.name || "Your business",
      branches: [{ code: "MAIN", name: "your branch" }],
      branch: "MAIN",
      catalogue: h.catalogue,
      invoice: invoiceFromCatalogue(h.catalogue),
    };
  } catch {
    return null;
  }
}

const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

export default function Demo({ initial }: { initial?: string }) {
  const [choice, setChoice] = useState(initial && (initial === "yours" || SAMPLES.some((s) => s.id === initial)) ? initial : SAMPLES[0].id);
  const [yours, setYours] = useState<Setup | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [run, setRun] = useState<Run>({ phase: "idle" });
  const [tab, setTab] = useState<Tab>("request");
  const [error, setError] = useState<string | null>(null);
  const loading = useRef(0);

  useEffect(() => {
    setYours(loadHandoff());
  }, []);

  useEffect(() => {
    const token = ++loading.current;
    setRun({ phase: "idle" });
    setTab("request");
    setError(null);
    if (choice === "yours") {
      const h = loadHandoff();
      if (h) setSetup(h);
      else setChoice(SAMPLES[0].id);
      return;
    }
    loadSample(choice)
      .then((s) => token === loading.current && setSetup(s))
      .catch((e) => token === loading.current && setError(e instanceof Error ? e.message : "The sample couldn't be loaded."));
  }, [choice]);

  // Reveal the steps one after another once the API has answered.
  useEffect(() => {
    if (run.phase !== "done" || run.shown >= 4) return;
    const t = setTimeout(() => setRun((r) => (r.phase === "done" ? { ...r, shown: r.shown + 1 } : r)), 650);
    return () => clearTimeout(t);
  }, [run]);

  const inv = setup?.invoice;
  const currency = setup?.catalogue.currency ?? "GBP";
  const subtotal = inv ? inv.lines.reduce((s, l) => s + l.quantity * l.price, 0) : 0;
  const total = Math.round(subtotal * (1 + VAT) * 100) / 100;
  const money = (n: number) => formatPrice(n, currency);

  const request = setup && {
    account: setup.invoice.account,
    branch: setup.branch,
    invoice: {
      number: setup.invoice.number,
      status: "paid",
      paid_at: run.phase === "done" ? run.paidAt : "(when the customer pays)",
      lines: setup.invoice.lines.map(({ description, quantity }) => ({ description, quantity })),
    },
  };

  async function pay() {
    if (!setup || !request) return;
    const paidAt = new Date().toISOString();
    setRun({ phase: "paying" });
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...request,
          invoice: { ...request.invoice, paid_at: paidAt },
          wholesaler: { name: setup.wholesaler, branches: setup.branches, catalogue: setup.catalogue },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.order) throw new Error(json.message ?? "The API didn't accept the invoice.");
      setRun({ phase: "done", order: json.order, paidAt, shown: 1 });
      setTab("response");
    } catch (e) {
      setRun({ phase: "error", message: e instanceof Error ? e.message : "Couldn't reach the API." });
    }
  }

  const order = run.phase === "done" ? run.order : null;
  const shown = run.phase === "done" ? run.shown : 0;
  const webhook = order && {
    event: order.status === "reserved" ? "order.reserved" : "order.needs_check",
    data: {
      order_id: order.id,
      account: order.account,
      branch: order.branch.code,
      reference: order.reference,
      collect: order.collect,
      lines: order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price: l.unit_price })),
      to_check: order.to_check.map((c) => ({ description: c.description, quantity: c.quantity, reason: c.reason })),
      net_total: order.totals.net,
      currency: order.totals.currency,
    },
  };
  const code =
    tab === "request"
      ? request
        ? `POST /api/v1/orders\n\n${JSON.stringify(request, null, 2)}`
        : ""
      : tab === "response"
        ? order
          ? `201 Created\n\n${JSON.stringify({ order }, null, 2)}`
          : "Pay the invoice to see the response."
        : webhook
          ? `POST https://your-trade-account-system.example/webhooks/orders\n\n${JSON.stringify(webhook, null, 2)}`
          : "Pay the invoice to see what your system receives.";

  const choices = [...SAMPLES.map((s) => ({ id: s.id as string, label: s.label })), ...(yours ? [{ id: "yours", label: yours.wholesaler }] : [])];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <p className="text-[13px] font-medium text-faint">Live demo</p>
      <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]">A paid invoice becomes a branch order</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        When a contractor&apos;s customer pays, the materials on the invoice are matched to the wholesaler&apos;s codes, ordered from the contractor&apos;s branch
        and reserved for pickup. This is the real API, running on a sample wholesaler.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-1" role="tablist" aria-label="Wholesaler">
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={choice === c.id}
            onClick={() => setChoice(c.id)}
            className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${choice === c.id ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {error ? <p className="mt-6 text-[14px] text-bad">{error}</p> : null}

      {setup && inv ? (
        <>
          <div className="mt-5 grid gap-8 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl border border-line">
              <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-faint">The contractor&apos;s invoice, in their invoicing software</p>
                  <h2 className="mt-1 text-[16px] font-semibold">{inv.contractor}</h2>
                  <p className="text-[13px] text-muted">
                    {inv.number} · {inv.job} · {inv.customer}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium ${order ? "bg-good/10 text-good" : "bg-canvas text-muted"}`}>
                  {order ? "Paid" : "Unpaid"}
                </span>
              </header>
              <table className="w-full text-[13.5px]">
                <tbody>
                  {inv.lines.map((l, i) => (
                    <tr key={i} className="border-b border-line/70 last:border-0">
                      <td className="w-10 py-2 pl-5 pr-2 align-top tabular-nums text-muted">{l.quantity}×</td>
                      <td className="py-2 pr-2 align-top">{l.description}</td>
                      <td className="py-2 pr-5 text-right align-top tabular-nums">{money(l.quantity * l.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <footer className="border-t border-line px-5 py-4 text-[13.5px]">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{money(subtotal)}</span>
                </div>
                <div className="mt-1 flex justify-between text-muted">
                  <span>VAT 20%</span>
                  <span className="tabular-nums">{money(total - subtotal)}</span>
                </div>
                <div className="mt-1 flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{money(total)}</span>
                </div>
                {run.phase === "done" ? (
                  <button type="button" onClick={() => setRun({ phase: "idle" })} className={`${BUTTON.utility} mt-4 h-11 w-full text-[14px]`}>
                    Run it again
                  </button>
                ) : (
                  <button type="button" onClick={pay} disabled={run.phase === "paying"} className={`${BUTTON.primary} mt-4 h-11 w-full text-[14px]`}>
                    {run.phase === "paying" ? <Spinner className="h-4 w-4 animate-spin" /> : null}
                    The customer pays {money(total)}
                  </button>
                )}
                {run.phase === "error" ? <p className="mt-2 text-[13px] text-bad">{run.message}</p> : null}
              </footer>
            </section>

            <section className="min-w-0">
              <h2 className="text-[12px] font-medium text-faint">What happens next</h2>
              <ol className="mt-3 space-y-6">
                <Step n={1} done={shown >= 1} busy={run.phase === "paying"} title="Invoice paid">
                  {order && run.phase === "done" ? `${money(total)} by card at ${clock(run.paidAt)}. The invoicing software sends it to the API.` : null}
                </Step>
                <Step n={2} done={shown >= 2} title="Order made from the invoice">
                  {order && shown >= 2 ? <Matched order={order} wholesaler={setup.wholesaler} money={money} /> : null}
                </Step>
                <Step n={3} done={shown >= 3} title={order && shown >= 3 ? `Reserved at ${setup.wholesaler}, ${order.branch.name}` : "Reserved at the contractor's branch"}>
                  {order && shown >= 3
                    ? `Ready to collect from ${order.collect.ready_label}. ${money(order.totals.net)} of materials at trade price, on account ${order.account}. Your trade account system gets it by webhook.`
                    : null}
                </Step>
                <Step n={4} done={shown >= 4} title="Contractor told">
                  {order && shown >= 4 ? (
                    <span className="mt-1 block rounded-lg bg-canvas px-3 py-2 text-ink">
                      Your materials for {order.reference} are reserved at {setup.wholesaler}, {order.branch.name}: ready from {order.collect.ready_label}.
                      {order.to_check.length ? ` ${order.to_check.length} ${order.to_check.length === 1 ? "item" : "items"} to confirm at the counter.` : ""}
                    </span>
                  ) : null}
                </Step>
              </ol>
            </section>
          </div>

          <section className="mt-12 min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold">The API</h2>
                <p className="mt-1 text-[13.5px] text-muted">What the invoicing software sends, what it gets back, and what your trade account system receives.</p>
              </div>
              <div className="flex items-center gap-1" role="tablist" aria-label="API">
                {(["request", "response", "webhook"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${tab === t ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
                  >
                    {t === "request" ? "Request" : t === "response" ? "Response" : "Webhook"}
                  </button>
                ))}
              </div>
            </div>
            <pre className="mt-3 max-h-[480px] overflow-auto rounded-lg bg-ink p-4 text-[12px] leading-relaxed text-paper">{code}</pre>
            <p className="mt-2 text-[12px] text-faint">
              Live, an API key identifies the wholesaler, whose catalogue and branches are stored. In this demo they travel with the request.
            </p>
          </section>

          <section className="mt-12 rounded-2xl bg-canvas px-6 py-8 sm:px-10">
            <h2 className="text-[20px] font-semibold tracking-tight">See it on your own products</h2>
            <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
              Book a 15-minute call. Send your price file beforehand and we&apos;ll run an invoice through your own codes and prices.
            </p>
            <Link href="/book" className={`${BUTTON.primary} mt-5 h-11 px-5 text-[14px]`}>
              <Calendar className="h-4 w-4" /> Book a 15-minute demo
            </Link>
          </section>
        </>
      ) : !error ? (
        <div className="py-24 text-center">
          <Spinner className="mx-auto h-5 w-5 animate-spin text-muted" />
        </div>
      ) : null}
    </main>
  );
}

function Step({ n, done, busy, title, children }: { n: number; done: boolean; busy?: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors ${
          done ? "bg-good text-white" : "bg-canvas text-faint"
        }`}
      >
        {busy ? <Spinner className="h-3.5 w-3.5 animate-spin" /> : done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[15px] font-medium ${done ? "text-ink" : "text-faint"}`}>{title}</p>
        {children ? <div className="mt-1 text-[13.5px] leading-relaxed text-muted">{children}</div> : null}
      </div>
    </li>
  );
}

function Matched({ order, wholesaler, money }: { order: OrderConfirmation; wholesaler: string; money: (n: number) => string }) {
  const materials = order.lines.length + order.to_check.length;
  return (
    <>
      <p>
        {order.lines.length} of {materials} material {materials === 1 ? "line" : "lines"} matched to {possessive(wholesaler)} codes and trade prices.
      </p>
      <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
        {order.lines.map((l) => (
          <li key={l.line} className="flex items-start gap-3 px-3 py-2">
            <span className="w-8 shrink-0 tabular-nums text-muted">{l.quantity}×</span>
            <span className="min-w-0 flex-1">
              <span className="block text-ink">{l.product}</span>
              <span className="block truncate text-[12px] text-faint">
                {l.sku} · from &ldquo;{l.description}&rdquo;
              </span>
            </span>
            <span className="shrink-0 tabular-nums text-ink">{l.total !== null ? money(l.total) : "POA"}</span>
          </li>
        ))}
      </ul>
      {order.to_check.length ? (
        <div className="mt-2 rounded-lg bg-canvas px-3 py-2">
          <p className="font-medium text-warn">For the branch to confirm</p>
          {order.to_check.map((c) => (
            <p key={c.line}>
              {c.quantity}× {c.description} <span className="text-faint">· {REASON[c.reason]}</span>
            </p>
          ))}
        </div>
      ) : null}
      {order.skipped.length ? <p className="mt-2 text-[12.5px] text-faint">Left out as labour: {order.skipped.map((s) => s.description).join("; ")}</p> : null}
    </>
  );
}
