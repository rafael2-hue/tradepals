import { Quote } from "lucide-react";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const quotes = [
  {
    text: "I spend every evening writing quotes. By the time I send them, half the customers have gone with someone faster.",
    who: "Electrician, Birmingham",
  },
  {
    text: "Chasing invoices is the worst part of the job. I just want it to send the reminders and take the payment for me.",
    who: "Heating engineer, Leeds",
  },
  {
    text: "Certificates are the bit I dread. If I could fill them on site and be done, that would give me my Sundays back.",
    who: "Electrician, Bristol",
  },
];

const trust = [
  "Payments secured by Stripe",
  "Sign in with Apple",
  "Certificates to BS 7671",
  "UK GDPR, your data stays yours",
];

export default function SocialProof() {
  return (
    <section className="bg-paper py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Built with tradespeople</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            We built it because they asked
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            We sat with electricians and heating engineers while we built
            TradePals. These are the things they kept telling us.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {quotes.map((q) => (
            <figure
              key={q.who}
              className="flex flex-col rounded-card border border-line bg-canvas p-7"
            >
              <Quote className="h-7 w-7 text-brand-200" fill="currentColor" />
              <blockquote className="mt-4 flex-1 text-[16px] leading-relaxed text-ink">
                {q.text}
              </blockquote>
              <figcaption className="mt-5 text-[14px] font-medium text-muted">
                {q.who}
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-[14px] font-medium text-faint">
          {trust.map((t, i) => (
            <span key={t} className="flex items-center gap-7">
              {t}
              {i < trust.length - 1 && (
                <span className="h-1 w-1 rounded-full bg-line" />
              )}
            </span>
          ))}
        </div>
      </Container>
    </section>
  );
}
