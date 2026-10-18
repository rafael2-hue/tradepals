import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { BUTTON } from "@/components/ui";

/**
 * Written for the buyer in the model (founder, 18 Oct 2026): a trade wholesaler's Head of
 * Digital, Ecommerce or Commercial Director, licensing order routing for their branch
 * network. The pitch is market share: the material spend on every paid job lands at
 * their branch. No self-serve sign-up or prices here; the sale is a demo and a licence.
 */

const STEPS = [
  {
    title: "Your catalogue, loaded in minutes",
    body: "Send the price file you already have, in any format. Every product, size, code and trade price is read and ready to match.",
  },
  {
    title: "A contractor's invoice is paid",
    body: "Their invoicing software sends it to the API. Each line (“2.5mm T&E 100m”, “MCB 32A type B”) is matched to your code and trade price, and labour is left out.",
  },
  {
    title: "Your branch gets the order",
    body: "Routed to the contractor's branch and reserved for pickup. Your trade account system receives it by webhook, and the contractor is told when it's ready.",
  },
];

const WHY = [
  { title: "The spend lands with you", body: "The materials on a paid job are ordered from your branch the moment the customer pays, before the contractor shops around." },
  { title: "Orders arrive keyed in", body: "Your codes, quantities and trade prices on every line, not calls and emails for the counter to type up." },
  { title: "Anything unclear is flagged", body: "A line that doesn't match one product for certain goes to the branch to confirm. Nothing is guessed." },
];

// Wholesalers whose trade customers quote and invoice jobs, then buy the materials.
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

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <section className="max-w-2xl py-16 sm:py-24">
          <p className="text-[13px] font-medium text-faint">Order routing for trade wholesalers and distributors</p>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[46px]">Every paid invoice becomes an order at your branch.</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
            When a contractor&apos;s customer pays their invoice, the materials on it are ordered from your branch and reserved for pickup, before the contractor
            has a reason to buy anywhere else. Licensed to your branch network, connected to your trade account system by API and webhook.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/demo" className={`${BUTTON.primary} h-11 px-5 text-[14px]`}>
              See it route an order
            </Link>
            <Link href="/new" className={`${BUTTON.utility} h-11 px-4 text-[14px]`}>
              Load your catalogue
            </Link>
          </div>
        </section>

        <section className="grid gap-8 border-t border-line py-14 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title}>
              <p className="text-[13px] font-medium text-faint">{i + 1}</p>
              <h2 className="mt-2 text-[16px] font-semibold">{s.title}</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-8 border-t border-line py-14 sm:grid-cols-3">
          {WHY.map((w) => (
            <div key={w.title}>
              <h2 className="text-[16px] font-semibold">{w.title}</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{w.body}</p>
            </div>
          ))}
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-[20px] font-semibold tracking-tight">For wholesalers with branches, in any trade that supplies contractors</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            If your trade customers quote and invoice jobs and then buy the materials, every paid invoice is an order waiting to happen.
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
          <h2 className="text-[20px] font-semibold tracking-tight">Licensed per network</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            A one-off setup and integration with your trade account system, an annual licence covering every branch, and a small fee per order routed beyond the
            volume your licence includes.
          </p>
          <Link href="/demo" className={`${BUTTON.primary} mt-6 h-11 px-5 text-[14px]`}>
            See it route an order
          </Link>
        </section>
      </main>
    </>
  );
}
