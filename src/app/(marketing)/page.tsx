import Link from "next/link";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * The tradepals.co one-pager (WEB-325, mock 01) — topbar + intro row + the
 * live demo app in an iframe, exactly one viewport tall on desktop (the
 * layout column is min-h-screen and nothing here forces overflow, so the
 * frame's flex-1 absorbs the slack and the page never scrolls). Below lg it
 * collapses to the mobile hero (mock 06) — headline, two CTAs, no iframe.
 */
export default function Home() {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      {/* Desktop intro row */}
      <div className="hidden items-baseline gap-2.5 px-7 pb-3 pt-0.5 lg:flex">
        <p className="text-[13px] font-semibold text-ink">
          This is the actual app, live with example data. Click around.
        </p>
        <p className="text-[13px] text-muted">
          Quote, invoice, certify, schedule and get paid. Every job from enquiry to paid, your
          whole team on one record.
        </p>
      </div>

      {/* Desktop app frame — definite height (topbar 58 + intro ~34 + footer 50):
          percentage heights can't resolve through the layout's min-h-screen chain,
          so flex-1 alone collapses the iframe to its 150px default. */}
      <div className="hidden px-7 lg:block lg:h-[calc(100vh-142px)] lg:min-h-[480px]">
        <div className="h-full overflow-hidden rounded-[14px] border border-line bg-canvas shadow-[0_1px_2px_rgba(13,13,13,0.04),0_8px_28px_rgba(13,13,13,0.05)]">
          <iframe src="/demo/jobs" title="TradePals live demo" className="h-full w-full" />
        </div>
      </div>

      {/* Mobile hero (mock 06) */}
      <div className="flex flex-1 flex-col px-6 pb-4 lg:hidden">
        <h1 className="pb-3 pt-6 text-[27px] font-bold leading-[1.16] tracking-tight text-ink">
          The workflow tool for electricians.
        </h1>
        <p className="text-[14.5px] leading-relaxed text-muted">
          Quote, invoice, certify, schedule and get paid. Every job from enquiry to paid, with
          your whole team on one live record.
        </p>
        <div className="flex flex-col gap-2.5 pb-1.5 pt-5">
          <Link
            href={APP_SIGNUP_URL}
            className="rounded-[11px] bg-ink p-[13px] text-center text-[14.5px] font-semibold text-paper"
          >
            Get started free
          </Link>
          <Link
            href="/demo"
            className="rounded-[11px] border border-line p-3 text-center text-[14.5px] font-semibold text-ink shadow-button"
          >
            Try the live demo →
          </Link>
        </div>
      </div>
    </main>
  );
}
