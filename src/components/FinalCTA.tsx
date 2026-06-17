import { ArrowRight } from "lucide-react";
import { Container } from "./ui/Container";
import { Button } from "./ui/Button";
import { APP_STORE_URL } from "@/lib/links";

export default function FinalCTA() {
  return (
    <section id="get-started" className="bg-paper py-24 sm:py-28">
      <Container>
        <div className="relative overflow-hidden rounded-[32px] bg-ink px-6 py-20 text-center sm:px-12">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
              backgroundSize: "28px 28px",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 h-[380px] w-[380px] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="font-display text-[clamp(2.1rem,4.5vw,3.2rem)] font-bold leading-[1.05] tracking-[-0.02em] text-white">
              Get your evenings back
            </h2>
            <p className="mt-5 text-[18px] leading-relaxed text-white/65">
              Quote, invoice and certify from your phone. Start free and see it
              on your next job.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Button variant="primary" size="lg" href={APP_STORE_URL}>
                Get TradePals
                <ArrowRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-0.5" />
              </Button>
              <Button
                variant="ghost"
                size="lg"
                href="#pricing"
                className="text-white hover:bg-white/10"
              >
                See pricing
              </Button>
            </div>
            <p className="mt-6 text-[14px] text-white/45">
              Free to start. Cancel anytime.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
