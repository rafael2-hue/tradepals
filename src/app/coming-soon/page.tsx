import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "TradePals — Launching Soon",
  description: "The workflow tool for tradesmen. Launching soon.",
  robots: { index: false, follow: false },
};

export default function ComingSoon() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
      <div className="flex max-w-xl flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="TradePals" className="h-11 w-auto" />

        <span className="mt-12 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-1.5 text-sm font-semibold text-brand-600">
          <span className="h-2 w-2 rounded-full bg-brand-500" />
          Launching soon
        </span>

        <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Something great is coming for the trades.
        </h1>

        <p className="mt-5 text-lg leading-relaxed text-slate-500">
          TradePals is the workflow tool for tradesmen — the quote, invoice and
          certificate fall out of a conversation, not a form. We&apos;re putting
          the finishing touches on it. Check back soon.
        </p>
      </div>

      <footer className="absolute bottom-8 flex items-center gap-6 text-sm text-slate-400">
        <Link href="/privacy" className="transition-colors hover:text-slate-600">
          Privacy
        </Link>
        <Link href="/terms" className="transition-colors hover:text-slate-600">
          Terms
        </Link>
        <a
          href="mailto:support@tradepals.co"
          className="transition-colors hover:text-slate-600"
        >
          support@tradepals.co
        </a>
      </footer>
    </main>
  );
}
