import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { Calendar, Check, Clock, Video } from "@/components/icons";
import { BUTTON } from "@/components/ui";
import { bookingEmbed, resolveBookingUrl } from "@/lib/booking";
import { BOOKING_URL } from "@/lib/brand";

export const metadata: Metadata = { title: "Book a demo" };
// A calendar.app.google share link is followed to its booking page at build time, then once a day.
export const revalidate = 86400;

const COVERS = [
  "We pay an invoice and you watch it turn into an order at a branch.",
  "Send us your price list first and we'll show it with your own products and prices.",
  "How set-up works, and what it costs for your branches.",
];

export default async function BookPage() {
  const embed = BOOKING_URL ? bookingEmbed(await resolveBookingUrl(BOOKING_URL)) : null;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 pb-20 pt-10 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section>
            <h1 className="text-[30px] font-semibold leading-tight tracking-tight sm:text-[36px]">Book a 15-minute demo</h1>
            <p className="mt-3 text-[16px] leading-relaxed text-muted">
              See how a paid invoice turns into an order at your branch, and what it would take to set up.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-muted">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> 15 minutes
              </span>
              <span className="flex items-center gap-1.5">
                <Video className="h-4 w-4" /> Video call
              </span>
            </div>
            <h2 className="mt-8 text-[15px] font-semibold">What we&apos;ll cover</h2>
            <ul className="mt-3 space-y-3">
              {COVERS.map((c) => (
                <li key={c} className="flex gap-3 text-[14.5px] leading-relaxed">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-good" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[13.5px] leading-relaxed text-muted">
              Who should join: whoever runs your online ordering or your trade counters. To see your own products on the call, reply to the booking
              email with your price list (a spreadsheet or PDF).
            </p>
          </section>

          {/* On a phone the calendar comes first: whoever tapped "Book a demo" wants to book. */}
          <section className="order-first min-w-0 lg:order-none">
            {embed ? (
              <>
                <iframe
                  src={embed}
                  title="Pick a time for your demo"
                  className="h-[720px] w-full rounded-xl border border-line bg-paper"
                />
                <p className="mt-3 text-[13px] text-muted">
                  Calendar not showing?{" "}
                  <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2">
                    Open it in a new tab
                  </a>
                  .
                </p>
              </>
            ) : BOOKING_URL ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl bg-canvas px-6 py-12 text-center">
                <Calendar className="h-6 w-6 text-muted" />
                <p className="mt-3 text-[16px] font-semibold">Pick a time that suits you</p>
                <p className="mt-1 max-w-sm text-[13.5px] text-muted">Our booking calendar opens in a new tab. You&apos;ll get a confirmation with the video link.</p>
                <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className={`${BUTTON.primary} mt-5 h-11 px-5 text-[14px]`}>
                  <Calendar className="h-4 w-4" /> Pick a time
                </a>
              </div>
            ) : (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-12 text-center">
                <Calendar className="h-6 w-6 text-faint" />
                <p className="mt-3 text-[15px] font-medium">Online booking opens shortly</p>
                <p className="mt-1 max-w-sm text-[13.5px] text-muted">In the meantime, you can watch a paid invoice become a branch order.</p>
                <Link href="/demo" className={`${BUTTON.utility} mt-5`}>
                  See it work
                </Link>
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
