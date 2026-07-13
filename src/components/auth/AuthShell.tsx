import type { ReactNode } from "react";

/**
 * WEB-412 — the 40/60 auth split used by signup, login, onboarding and
 * forgot-password.
 *
 * LEFT 40% is an onyx (#0D0D0D) brand panel: logo top-left, the slogan in the
 * middle, the "TradePals" wordmark bottom-left. It's a fixed brand lockup, so —
 * unlike the rest of the app — it does NOT invert by theme: it always renders
 * onyx with light text (explicit colours, not the semantic ink/paper tokens
 * that flip). Same rationale as the force-light print artifacts in Design.md.
 *
 * RIGHT 60% is the interactive column; the page passes its content as children.
 * Below `lg` the brand panel is hidden and the form takes the full width.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen bg-canvas">
      <aside className="relative hidden w-2/5 shrink-0 flex-col justify-between bg-[#0d0d0d] p-10 lg:flex xl:p-14">
        {/* Logo — top-left */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="TradePals" className="h-10 w-auto" />

        {/* Slogan — middle */}
        <p className="max-w-[15ch] text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-white">
          The workflow tool for electricians
        </p>

        {/* Wordmark — bottom-left */}
        <p className="text-[16px] font-semibold tracking-[-0.01em] text-white/90">TradePals</p>
      </aside>

      <section className="flex w-full flex-col items-center justify-center overflow-y-auto px-5 py-12 sm:px-10 lg:w-3/5">
        <div className="w-full max-w-[380px]">{children}</div>
      </section>
    </main>
  );
}
