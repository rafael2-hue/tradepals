import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { ArrowRight } from "@/components/icons";
import { BUTTON } from "@/components/ui";
import { SAMPLES } from "@/lib/samples";

const STEPS = [
  { title: "Drop in your price list", body: "The Excel sheet, CSV or PDF you already send out. However it's laid out." },
  { title: "Your catalogue builds itself", body: "Categories, products, sizes and prices, ready to tap through. Check it, fix anything, publish." },
  { title: "Customers order, you get the orders", body: "Share a link or a QR code. Orders land on your board and customers get updates as you work them." },
];

// Not a limit, just the kinds of supplier a visitor should recognise themselves in.
const TRADES = [
  "Building & timber",
  "Food & drink",
  "Cleaning & hygiene",
  "Electrical",
  "Plumbing & heating",
  "Motor parts",
  "Hair & beauty",
  "Packaging",
  "Garden & horticulture",
  "Office supplies",
  "Catering equipment",
  "Pet supplies",
  "Medical & dental",
  "Agricultural",
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <section className="max-w-2xl py-16 sm:py-24">
          <h1 className="text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[46px]">Your price list, an ordering app for your customers in minutes.</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
            For any wholesaler or distributor whose customers still order by phone, email or WhatsApp. Drop in your price list; your customers tap through it and
            order; you work the orders on one board.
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

        <section className="border-t border-line py-14">
          <h2 className="text-[20px] font-semibold tracking-tight">For any trade that sells from a price list</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            If your customers are businesses that reorder from you, it works the same way: their products a few taps away, and their orders on your board instead
            of in your inbox.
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
          <h2 className="text-[20px] font-semibold tracking-tight">See it with a sample list</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            Each is laid out the way that trade&apos;s price lists usually are. Open one and tap through the result as a customer would.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLES.map((s) => (
              <Link
                key={s.id}
                href={`/new?sample=${s.id}`}
                className="group flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3.5 transition-colors hover:bg-ink/5"
              >
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">{s.label}</span>
                  <span className="block truncate text-[12.5px] text-faint">{s.name}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-colors group-hover:text-ink" />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
