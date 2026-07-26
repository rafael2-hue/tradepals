import Link from "next/link";
import { Mic, ShieldCheck, Wallet, Sparkles, Users, RefreshCw } from "@/lib/icons";
import { APP_SIGNUP_URL } from "@/lib/links";

/**
 * The tradepals.co one-pager (WEB-325, mock 01) — topbar + intro row + the
 * live demo app in an iframe, exactly one viewport tall on desktop (the
 * layout column is min-h-screen and nothing here forces overflow, so the
 * frame's flex-1 absorbs the slack and the page never scrolls). Below lg the
 * iframe can't earn its keep, so instead of the bare hero we show the hero
 * plus a feature stack (WEB-481) — copy mirrors the pricing/about pages so
 * claims stay consistent, and it fills the void on the surfaces tradespeople
 * actually browse on.
 */
const MOBILE_FEATURES: { icon: typeof Mic; t: string; d: string }[] = [
  {
    icon: Mic,
    t: "Quote by voice or by hand",
    d: "Speak a quote on the tools or type it at the desk. Either way it lands on the job.",
  },
  {
    icon: ShieldCheck,
    t: "Built to BS 7671",
    d: "EICR, EIC, Minor Works and more, grounded in the 18th Edition.",
  },
  {
    icon: Wallet,
    t: "You only pay when you get paid",
    d: "Free to use. We take 3.9% when an invoice is paid through the app. Quiet month, pay nothing.",
  },
  {
    icon: Sparkles,
    t: "SPARK, the office assistant",
    d: "The office assistant, included on every account.",
  },
  {
    icon: Users,
    t: "Your whole team included",
    d: "Roles and permissions for everyone on the firm, even on the free plan.",
  },
  {
    icon: RefreshCw,
    t: "One live record",
    d: "Office and site on the same job, synced in about a second.",
  },
];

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

      {/* Mobile / tablet (mock 06) — hero + feature stack so < lg isn't a bare
          void where the desktop iframe would be (WEB-481). */}
      <div className="flex flex-col px-6 pb-10 lg:hidden">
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

        <section className="pt-9">
          <p className="pb-3 text-[12.5px] font-semibold text-faint">Everything the firm runs on</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {MOBILE_FEATURES.map((f) => (
              <li
                key={f.t}
                className="flex items-start gap-3 rounded-[14px] border border-line p-4"
              >
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-canvas text-ink">
                  <f.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-ink">{f.t}</p>
                  <p className="pt-0.5 text-[12.5px] leading-normal text-muted">{f.d}</p>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
