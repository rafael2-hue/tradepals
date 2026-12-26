import { FEE_LABEL } from "@/lib/fees";
import { Calculator, CreditCard, Fingerprint } from "@/lib/icons";
import { Container } from "./ui/Container";
import { Eyebrow } from "./ui/Eyebrow";

const groups = [
  {
    icon: Calculator,
    title: "Your accounting",
    body: "Invoices flow straight into the books you already keep.",
    items: ["FreeAgent", "Xero", "QuickBooks"],
  },
  {
    icon: CreditCard,
    title: "Getting paid",
    body: `Take card payments on the spot for ${FEE_LABEL}.`,
    items: ["Stripe", "Apple Pay", "Google Pay"],
  },
  {
    icon: Fingerprint,
    title: "Signing in",
    body: "One tap to get started. No new password to remember.",
    items: ["Apple", "Google"],
  },
];

export default function Integrations() {
  return (
    <section className="bg-canvas py-24 sm:py-28">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Works with your tools</Eyebrow>
          <h2 className="mt-5 font-display text-[clamp(2rem,4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-ink">
            Fits the way you already work
          </h2>
          <p className="mt-4 text-[18px] leading-relaxed text-muted">
            Connect your books, take payments, and sign in fast. No double
            entry.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {groups.map(({ icon: Icon, title, body, items }) => (
            <div key={title} className="rounded-card border border-line bg-paper p-7">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="mt-5 font-display text-[19px] font-semibold tracking-tight text-ink">
                {title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {items.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
