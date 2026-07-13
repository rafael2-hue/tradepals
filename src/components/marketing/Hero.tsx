import Section from "./Section";
import { HeroBoard } from "./illustrations";
import { APP_SIGNUP_URL } from "@/lib/links";

/** WEB-315 hero — the thesis + the WEB-314 signature illustration. */
export default function Hero() {
  return (
    <Section>
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-10">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1.5 pl-3 pr-4 text-[13px] font-medium text-muted shadow-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden />
            Built for UK electricians
          </div>

          <h1 className="mt-6 text-[clamp(2.5rem,5vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-ink">
            The workflow tool for electricians
          </h1>

          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            Speak a voice note on site. TradePals turns it into the quote, the
            invoice and the certificate, so the paperwork is done before you
            leave the driveway.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={APP_SIGNUP_URL}
              className="rounded-lg bg-ink px-5 py-3 text-[15px] font-medium text-paper shadow-soft transition-opacity hover:opacity-90"
            >
              Get started
            </a>
            <a
              href="#features"
              className="rounded-lg bg-paper px-5 py-3 text-[15px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
            >
              See how it works
            </a>
          </div>

          <p className="mt-5 text-[13px] text-faint">
            Free to download · iPhone and web
          </p>
        </div>

        <HeroBoard />
      </div>
    </Section>
  );
}
