import type { Metadata } from "next";
import FeedbackForm from "./FeedbackForm";

export const metadata: Metadata = {
  title: "Feedback | TradePals",
  description: "Tell us what to build next. Goes straight to the founders.",
};

/**
 * Feedback (WEB-325, mock 11) — centered header + the feedback card.
 */
export default function FeedbackPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[840px] px-6 pb-[70px] pt-[38px]">
        <div className="pt-5 text-center">
          <p className="pb-2.5 text-[12.5px] font-semibold text-faint">Feedback</p>
          <h1 className="pb-1.5 text-[31px] font-bold tracking-tight text-ink">
            Tell us what to build next.
          </h1>
          <p className="mx-auto max-w-[740px] text-[15px] leading-relaxed text-muted">
            Goes straight to the founders, not a form that disappears.
          </p>
        </div>
        <FeedbackForm />
      </div>
    </main>
  );
}
