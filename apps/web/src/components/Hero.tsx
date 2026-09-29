import { Container } from "./ui/Container";
import { AppStoreBadge } from "./ui/AppStoreBadge";
import CustomerQuoteEntry from "./CustomerQuoteEntry";
import EnvironmentCards from "./EnvironmentCards";
import { APP_STORE_URL } from "@/lib/links";

export default function Hero() {
  return (
    <section className="relative flex flex-1 items-center overflow-hidden bg-paper py-10 sm:py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute right-[-12%] top-0 -z-10 h-[560px] w-[560px] rounded-full bg-brand-500/[0.08] blur-3xl"
      />

      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
          {/* Copy, left aligned */}
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1.5 pl-3 pr-4 text-[13px] font-medium text-muted shadow-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              Built for electricians
            </div>

            <h1 className="mt-6 text-[clamp(2.7rem,5.4vw,4.3rem)] font-medium leading-[1.05] tracking-[-0.027em] text-ink">
              The workflow tool for individual electricians
            </h1>

            <p className="mt-5 max-w-lg text-[18px] leading-relaxed text-muted">
              Quote, invoice and certify straight from your phone. Spend less
              time on admin and more time on the tools.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <AppStoreBadge href={APP_STORE_URL} />
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <CustomerQuoteEntry />
            </div>
          </div>

          {/* Product, right side — phone with floating "where it's used" cards */}
          <div className="relative">
            <EnvironmentCards />
          </div>
        </div>
      </Container>
    </section>
  );
}
