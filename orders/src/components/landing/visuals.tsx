import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, Check, Clock } from "@/components/icons";

/**
 * The landing page's product pictures, drawn as small pieces of the product instead of
 * screenshots (Gmail shows a picture per feature). The codes and prices are the electrical
 * demo's (/demo), so a lead sees the same thing on the live demo.
 */

function Shot({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-canvas p-4 sm:p-8">{children}</div>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-paper p-4 text-[13.5px] shadow-sm ${className}`}>{children}</div>;
}

function Head({ over, title, badge, tone = "plain" }: { over: string; title: string; badge?: string; tone?: "plain" | "good" | "warn" }) {
  const badgeTone = tone === "good" ? "bg-good/10 text-good" : tone === "warn" ? "bg-warn/10 text-warn" : "bg-canvas text-ink";
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] text-faint">{over}</p>
        <p className="mt-0.5 text-[14.5px] font-semibold">{title}</p>
      </div>
      {badge ? <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium ${badgeTone}`}>{badge}</span> : null}
    </div>
  );
}

const ORDER = [
  { qty: 2, name: "Twin and earth cable 2.5mm²", code: "TE25-100", total: "£149.00" },
  { qty: 1, name: "Consumer unit, 14 way", code: "CU-DR14", total: "£94.50" },
  { qty: 12, name: "Double socket, brushed steel", code: "DSS-BS", total: "£117.60" },
];

function OrderLines() {
  return (
    <ul className="mt-3 divide-y divide-line">
      {ORDER.map((l) => (
        <li key={l.code} className="flex items-baseline justify-between gap-3 py-1.5">
          <span className="min-w-0">
            <span className="tabular-nums text-muted">{l.qty} ×</span> {l.name}
            <span className="block text-[12px] text-faint">Your code {l.code}</span>
          </span>
          <span className="shrink-0 tabular-nums">{l.total}</span>
        </li>
      ))}
    </ul>
  );
}

/** The hero: a contractor's paid invoice, then the order your branch gets. */
export function HeroShot() {
  return (
    <figure className="rounded-3xl bg-canvas p-4 sm:p-8" aria-label="A contractor's paid invoice becoming an order at a branch">
      <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6">
        <Card>
          <Head over="Invoice from Sparks & Co Electrical" title="Rewire, 3-bed semi" badge="Paid £3,310.20" tone="good" />
          <ul className="mt-3 space-y-1.5">
            <li>2 × 2.5mm T&amp;E cable 100m</li>
            <li>1 × Consumer unit 14 way dual RCD</li>
            <li>12 × Double switched socket brushed steel</li>
            <li className="text-faint">Labour: rewire, 3 days</li>
          </ul>
        </Card>
        <figcaption className="flex items-center justify-center gap-2 text-[12.5px] font-medium text-muted lg:flex-col">
          <ArrowDown className="h-4 w-4 lg:hidden" />
          <ArrowRight className="hidden h-5 w-5 lg:block" />
          Paid, so it&apos;s ordered
        </figcaption>
        <Card>
          <Head over="Order for your Leeds branch" title="Ready to collect from 07:30" badge="Put aside" />
          <OrderLines />
          <p className="mt-2 text-[12px] text-faint">Your codes and trade prices. Labour left out.</p>
        </Card>
      </div>
    </figure>
  );
}

export function MatchShot() {
  const rows = [
    { from: "2.5mm T&E cable 100m", to: "Twin and earth cable 6242Y, 2.5mm²", code: "TE25-100", price: "£74.50" },
    { from: "MCB 32A type B", to: "MCB Type B, 32A", code: "MCB-B32", price: "£4.20" },
    { from: "Fire rated downlight warm white", to: "Fire-rated LED downlight, Warm white 3000K", code: "FRD-3K", price: "£8.95" },
  ];
  return (
    <Shot>
      <Card>
        <Head over="Matched to your catalogue" title="Invoice INV-2041" />
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.code} className="rounded-lg bg-canvas px-3 py-2">
              <p className="text-[12px] text-faint">On the invoice: &ldquo;{r.from}&rdquo;</p>
              <p className="mt-0.5 flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  {r.to} <span className="text-[12px] text-faint">{r.code}</span>
                </span>
                <span className="shrink-0 tabular-nums">{r.price}</span>
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </Shot>
  );
}

export function LabourShot() {
  const rows = [
    { line: "2 × 2.5mm T&E cable 100m", out: false },
    { line: "1 × Consumer unit 14 way dual RCD", out: false },
    { line: "Labour: rewire, 3 days", out: true },
    { line: "Electrical installation certificate", out: true },
  ];
  return (
    <Shot>
      <Card>
        <Head over="Invoice INV-2041" title="What becomes the order" />
        <ul className="mt-3 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.line} className="flex items-center justify-between gap-3 py-2">
              <span className={r.out ? "text-faint" : ""}>{r.line}</span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium ${r.out ? "bg-canvas text-muted" : "bg-good/10 text-good"}`}>
                {r.out ? "Left out" : "Ordered"}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </Shot>
  );
}

export function RouteShot() {
  const branches = [
    { name: "Leeds", picked: true },
    { name: "Bradford", picked: false },
    { name: "Wakefield", picked: false },
  ];
  return (
    <Shot>
      <Card>
        <Head over="Sparks & Co Electrical · account SPARKS01" title="Sent to their branch" />
        <ul className="mt-3 space-y-2">
          {branches.map((b) => (
            <li
              key={b.name}
              className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${b.picked ? "border border-ink/20 bg-paper font-medium" : "bg-canvas text-muted"}`}
            >
              <span>{b.name} branch</span>
              {b.picked ? (
                <span className="flex items-center gap-1.5 text-[12.5px]">
                  <Clock className="h-3.5 w-3.5" /> Ready from 07:30
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </Shot>
  );
}

export function CheckShot() {
  return (
    <Shot>
      <Card>
        <Head over="Order ORD-1WMVCT5" title="For your branch to confirm" badge="1 to check" tone="warn" />
        <div className="mt-3 rounded-lg bg-canvas px-3 py-2.5">
          <p>3 × Mains smoke alarm interlinked</p>
          <p className="text-[12px] text-faint">Not in your catalogue, so it isn&apos;t guessed</p>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted">
          <Check className="h-3.5 w-3.5 text-good" /> 9 other lines matched for certain
        </p>
      </Card>
    </Shot>
  );
}

export function PaidOnlyShot() {
  return (
    <Shot>
      <div className="space-y-3">
        <Card>
          <Head over="Invoice INV-2040" title="Sent, not paid yet" badge="Unpaid" />
          <p className="mt-2 text-[12.5px] text-faint">No order. Nothing reaches your branch.</p>
        </Card>
        <Card>
          <Head over="Invoice INV-2041" title="Paid by the customer" badge="Paid" tone="good" />
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted">
            <Check className="h-3.5 w-3.5 text-good" /> Order ORD-1WMVCT5 sent to your Leeds branch
          </p>
        </Card>
      </div>
    </Shot>
  );
}

export function TraceShot() {
  const rows = [
    ["Contractor", "Sparks & Co Electrical"],
    ["Account", "SPARKS01"],
    ["Their invoice", "INV-2041"],
    ["Branch", "Leeds"],
    ["Paid", "Today, 10:42"],
  ];
  return (
    <Shot>
      <Card>
        <Head over="Order" title="ORD-1WMVCT5" />
        <dl className="mt-3 divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 py-1.5">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </Shot>
  );
}

export function PricesShot() {
  return (
    <Shot>
      <Card>
        <Head over="Order ORD-1WMVCT5 · your trade prices" title="On account SPARKS01" />
        <OrderLines />
        <div className="mt-2 flex justify-between border-t border-line pt-2 font-semibold">
          <span>9 lines</span>
          <span className="tabular-nums">£628.35</span>
        </div>
      </Card>
    </Shot>
  );
}

export function SpendShot() {
  return (
    <Shot>
      <Card className="text-center">
        <p className="text-[12px] text-faint">Materials ordered from your Leeds branch</p>
        <p className="mt-2 text-[40px] font-semibold tabular-nums tracking-tight">£628.35</p>
        <p className="mt-1 text-[13px] text-muted">The moment the customer paid INV-2041</p>
      </Card>
    </Shot>
  );
}

export function ReadyShot() {
  return (
    <Shot>
      <Card>
        <Head over="Leeds branch" title="Sparks & Co Electrical" badge="Put aside" />
        <div className="mt-3 flex items-center gap-3 rounded-lg bg-canvas px-3 py-3">
          <Clock className="h-5 w-5 text-muted" />
          <div>
            <p className="font-medium">Ready to collect from 07:30</p>
            <p className="text-[12px] text-faint">9 lines, picked and waiting at the counter</p>
          </div>
        </div>
      </Card>
    </Shot>
  );
}

export function KeyedShot() {
  const orders = [
    { id: "ORD-1WMVCT5", who: "Sparks & Co Electrical", lines: 9, total: "£628.35" },
    { id: "ORD-7QK2LP", who: "Holt Electrical Services", lines: 4, total: "£212.80" },
    { id: "ORD-3RX9DA", who: "Northern Rewires", lines: 12, total: "£1,046.10" },
  ];
  return (
    <Shot>
      <Card>
        <Head over="Leeds branch · today" title="Orders in" />
        <ul className="mt-3 divide-y divide-line">
          {orders.map((o) => (
            <li key={o.id} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0">
                {o.who}
                <span className="block text-[12px] text-faint">
                  {o.id} · {o.lines} lines, codes and quantities filled in
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{o.total}</span>
            </li>
          ))}
        </ul>
      </Card>
    </Shot>
  );
}

export function ConfirmShot() {
  return (
    <Shot>
      <Card>
        <Head over="In the contractor's invoicing software" title="INV-2041 · Rewire, 3-bed semi" badge="Paid" tone="good" />
        <div className="mt-3 rounded-lg bg-canvas px-3 py-2.5">
          <p className="font-medium">Materials ordered</p>
          <p className="text-[12.5px] text-muted">Put aside at the Leeds branch, ready from 07:30 tomorrow.</p>
        </div>
      </Card>
    </Shot>
  );
}

export function NoOrderingShot() {
  const steps = ["Invoice sent to the customer", "Customer pays", "Materials ordered for them"];
  return (
    <Shot>
      <Card>
        <Head over="Sparks & Co Electrical" title="What the contractor does" />
        <ol className="mt-3 space-y-2.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good text-white">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span className={i === 2 ? "font-medium" : ""}>{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[12.5px] text-faint">No phone call, no order form, nothing to chase.</p>
      </Card>
    </Shot>
  );
}

export function AccountShot() {
  return (
    <Shot>
      <Card>
        <Head over="Trade account SPARKS01" title="Sparks & Co Electrical" />
        <dl className="mt-3 divide-y divide-line">
          <div className="flex justify-between gap-3 py-1.5">
            <dt className="text-muted">Prices</dt>
            <dd className="font-medium">Their usual trade prices</dd>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <dt className="text-muted">Billing</dt>
            <dd className="font-medium">On their account, as today</dd>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <dt className="text-muted">Branch</dt>
            <dd className="font-medium">Leeds, as always</dd>
          </div>
        </dl>
      </Card>
    </Shot>
  );
}

/** The licence, in three parts (the model's pricing structure, no figures). */
export function LicenceShot() {
  const parts = [
    { title: "Setup", body: "Connected to your systems, catalogue loaded" },
    { title: "Annual licence", body: "Every branch in your network" },
    { title: "Per order", body: "Only beyond what your licence includes" },
  ];
  return (
    <Shot>
      <div className="grid gap-3">
        {parts.map((p, i) => (
          <Card key={p.title} className="flex items-center gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-semibold">{i + 1}</span>
            <span>
              <span className="block font-semibold">{p.title}</span>
              <span className="block text-[12.5px] text-muted">{p.body}</span>
            </span>
          </Card>
        ))}
      </div>
    </Shot>
  );
}
