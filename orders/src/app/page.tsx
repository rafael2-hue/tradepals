import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { BUTTON } from "@/components/ui";

const STEPS = [
  { title: "Drop in your price list", body: "The Excel sheet, CSV or PDF you already send out. However it's laid out." },
  { title: "Your catalogue builds itself", body: "Categories, products, sizes and prices, ready to tap through. Check it, fix anything, publish." },
  { title: "Customers order, you get the orders", body: "Share a link or a QR code. Orders land on your board and customers get updates as you work them." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <section className="max-w-2xl py-16 sm:py-24">
          <h1 className="text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[46px]">Your price list, an ordering app for your customers in minutes.</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
            For distributors who still take orders by phone, email and WhatsApp. Upload your catalogue; your customers tap through it and order; you work the orders on
            one board.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/new" className={`${BUTTON.primary} h-11 px-5 text-[14px]`}>
              Try it with your price list
            </Link>
            <span className="text-[13px] text-faint">Free to try. No account needed.</span>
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
      </main>
    </>
  );
}
