import type { ReactNode } from "react";
import Link from "next/link";

/**
 * WEB-412 / WEB-417 — the 40/60 auth split used by signup, login, onboarding,
 * forgot-password and reset.
 *
 * LEFT 40% is an onyx (#0D0D0D) brand panel: the slogan sits in the middle and
 * the brand lockup — logo + "TradePals" wordmark, together — sits bottom-left
 * (WEB-417 moved the logo down next to the wordmark). It's a fixed brand lockup,
 * so — unlike the rest of the app — it does NOT invert by theme: it always
 * renders onyx with light text (explicit colours, not the semantic ink/paper
 * tokens that flip). Same rationale as the force-light print artifacts in
 * Design.md.
 *
 * RIGHT 60% is the interactive column; the page passes its content as children.
 * Below `lg` the brand panel is hidden and the form takes the full width.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen bg-canvas">
      <aside className="relative hidden w-2/5 shrink-0 flex-col justify-between bg-[#0d0d0d] p-10 lg:flex xl:p-14">
        {/* Top spacer — keeps the slogan vertically centred via justify-between. */}
        <div aria-hidden />

        {/* Slogan — middle */}
        <p className="max-w-[15ch] text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-white">
          The workflow tool for electricians
        </p>

        {/* Brand lockup — logo + wordmark, together, bottom-left */}
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-8 w-auto" />
          <span className="text-[16px] font-semibold tracking-[-0.01em] text-white/90">TradePals</span>
        </div>
      </aside>

      <section className="flex w-full flex-col items-center justify-center overflow-y-auto px-5 py-12 sm:px-10 lg:w-3/5">
        <div className="w-full max-w-[380px]">{children}</div>
      </section>
    </main>
  );
}

/**
 * WEB-417 — on-brand legal fine print for the auth screens. Real links to our
 * own /terms and /privacy marketing routes. Neutral (never money-blue).
 */
export function AuthLegal() {
  return (
    <p className="mt-6 text-[12px] leading-[1.5] text-faint">
      By continuing, you agree to TradePals&apos;s{" "}
      <Link href="/terms" className="text-muted underline underline-offset-2 hover:text-ink">
        Terms of Service
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="text-muted underline underline-offset-2 hover:text-ink">
        Privacy Policy
      </Link>
      .
    </p>
  );
}
