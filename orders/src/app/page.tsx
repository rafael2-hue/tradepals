import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { ArrowDown, ArrowRight, Calendar, Check } from "@/components/icons";
import { BUTTON } from "@/components/ui";
import { PRODUCT_NAME } from "@/lib/brand";

/**
 * The page leads land on from a cold email (founder, 18 Oct 2026: "an easy to understand
 * landing page where I can send leads to", with a button to book a demo). Written for a
 * trade wholesaler's Head of Digital or Commercial Director, in plain words: no API or
 * webhook talk above the FAQ. Every path ends at /book. No prices here; the sale is a demo
 * and a licence.
 */

export const metadata: Metadata = {
  title: { absolute: `${PRODUCT_NAME}: when your trade customers get paid, you get the order` },
};

const STEPS = [
  { title: "A contractor invoices their customer", body: "For a rewire, a boiler swap, a loft conversion: the materials for the job are on the invoice." },
  { title: "The customer pays", body: "The moment it's paid, the materials on it come to you as an order. Labour and other non-stock lines are left out." },
  {
    title: "Your branch has it ready",
    body: "Each line is matched to your own product code and trade price, and the order is put aside at the contractor's branch for them to collect.",
  },
];

const WHY = [
  { title: "You win the spend", body: "The order lands with you the moment the job is paid for, before the contractor has a chance to shop around." },
  { title: "No orders to type up", body: "Every line arrives with your codes, quantities and prices. No phone calls, emails or WhatsApps to key in." },
  { title: "Nothing is guessed", body: "If a line could be more than one product, it's flagged for your branch to confirm. Nothing goes into an order on a guess." },
];

const TRADES = [
  "Electrical",
  "Plumbing & heating",
  "Building & timber",
  "Roofing",
  "HVAC & refrigeration",
  "Kitchens & bathrooms",
  "Tiles & flooring",
  "Paint & decorating",
  "Glass & glazing",
  "Landscaping",
  "Solar & EV",
  "Fire & security",
];

const ON_THE_CALL = [
  "We pay a contractor's invoice and you watch it become an order at a branch, live.",
  "Send your price file beforehand and we'll show it on your own products, codes and prices.",
  "We talk through connecting it to your systems, and what it costs for your branches.",
];

const FAQ = [
  {
    q: "How do you get our products?",
    a: "Send us the price file you already have: Excel, CSV or PDF, however it's laid out. We load it in minutes and nobody re-types it.",
  },
  {
    q: "How do orders reach our branches?",
    a: "We connect it to your trade account system as part of setup, so orders arrive where your team already works.",
  },
  {
    q: "What happens to labour, call-outs and certificates on an invoice?",
    a: "They're left out automatically. Only the materials become the order.",
  },
  {
    q: "What does it cost?",
    a: "A one-off setup, then an annual licence that covers every branch. We'll give you a price on the call.",
  },
];

function BookButton({ className = "" }: { className?: string }) {
  return (
    <Link href="/book" className={`${BUTTON.primary} h-11 px-5 text-[14px] ${className}`}>
      <Calendar className="h-4 w-4" /> Book a 15-minute demo
    </Link>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <section className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <p className="text-[13px] font-medium text-faint">For trade wholesalers and merchants with branches</p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight sm:text-[46px]">When your trade customers get paid, you get the order.</h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
              Electricians, plumbers and builders invoice their customers every day. The moment one of those invoices is paid, the materials on it arrive at your branch
              as an order, matched to your own product codes and prices and put aside for the contractor to collect.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <BookButton />
              <Link href="/demo" className={`${BUTTON.utility} h-11 px-4 text-[14px]`}>
                See it work <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-faint">15 minutes on a video call. We run an invoice through it, live.</p>
          </div>
          <InvoiceToOrder />
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-[22px] font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-canvas text-[13px] font-semibold text-ink">{i + 1}</span>
                <h3 className="mt-3 text-[16px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-[22px] font-semibold tracking-tight">Why wholesalers use it</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {WHY.map((w) => (
              <div key={w.title}>
                <h3 className="text-[16px] font-semibold">{w.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-[22px] font-semibold tracking-tight">Who it&apos;s for</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            Wholesalers and merchants whose customers are contractors, usually with 5 to 50 or more branches. If your customers quote and invoice jobs, then buy
            the materials, it works for you.
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {TRADES.map((t) => (
              <li key={t} className="rounded-full border border-line px-3 py-1 text-[13px] text-muted">
                {t}
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-line py-14">
          <div className="rounded-2xl bg-canvas px-6 py-10 sm:px-10">
            <h2 className="text-[22px] font-semibold tracking-tight">See it on your own products</h2>
            <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">A 15-minute video call:</p>
            <ul className="mt-5 max-w-2xl space-y-3">
              {ON_THE_CALL.map((t) => (
                <li key={t} className="flex gap-3 text-[15px] leading-relaxed">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-good" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <BookButton className="mt-8" />
          </div>
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-[22px] font-semibold tracking-tight">Questions</h2>
          <dl className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="text-[15px] font-semibold">{f.q}</dt>
                <dd className="mt-1.5 text-[14px] leading-relaxed text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** The whole idea in one picture: a contractor's paid invoice, then the order a branch gets. */
function InvoiceToOrder() {
  const order = [
    { code: "TE25-100", name: "Twin and earth cable 2.5mm²", qty: 2, total: "£149.00" },
    { code: "CU-DR14", name: "Consumer unit, 14 way", qty: 1, total: "£94.50" },
    { code: "DSS-BS", name: "Double socket, brushed steel", qty: 12, total: "£117.60" },
  ];
  return (
    <figure className="mx-auto w-full max-w-md" aria-label="A contractor's paid invoice becoming an order at a branch">
      <div className="rounded-xl border border-line bg-paper p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-faint">Invoice from Sparks &amp; Co Electrical</p>
            <p className="mt-0.5 text-[14.5px] font-semibold">Rewire, 3-bed semi</p>
          </div>
          <span className="shrink-0 rounded-full bg-good/10 px-2.5 py-0.5 text-[12px] font-medium text-good">Paid £3,310.20</span>
        </div>
        <ul className="mt-3 space-y-1.5 text-[13.5px]">
          <li>2 × 2.5mm T&amp;E cable 100m</li>
          <li>1 × Consumer unit 14 way dual RCD</li>
          <li>12 × Double switched socket brushed steel</li>
          <li className="text-faint">Labour: rewire, 3 days</li>
        </ul>
      </div>
      <figcaption className="flex items-center gap-2 py-3 pl-4 text-[12.5px] font-medium text-muted">
        <ArrowDown className="h-4 w-4" /> Paid, so the materials are sent to your branch
      </figcaption>
      <div className="rounded-xl border border-line bg-paper p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-faint">Order for your Leeds branch</p>
            <p className="mt-0.5 text-[14.5px] font-semibold">Ready to collect from 07:30</p>
          </div>
          <span className="shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-ink">Put aside</span>
        </div>
        <ul className="mt-3 divide-y divide-line text-[13.5px]">
          {order.map((l) => (
            <li key={l.code} className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="min-w-0">
                <span className="tabular-nums text-muted">{l.qty} ×</span> {l.name}
                <span className="block text-[12px] text-faint">Your code {l.code}</span>
              </span>
              <span className="shrink-0 tabular-nums">{l.total}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] text-faint">Your codes and trade prices. Labour left out.</p>
      </div>
    </figure>
  );
}
