import type { Metadata } from "next";
import EmbeddedPayment from "./EmbeddedPayment";

export const metadata: Metadata = {
  title: "Pay your invoice — TradePals",
  description: "Pay your TradePals invoice securely.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Params = { id: string };

/**
 * WEB-137 — branded, embedded invoice payment.
 *
 * The old version 302-redirected to Stripe-hosted Checkout. It now renders an
 * embedded Stripe Payment Element on a branded page (see EmbeddedPayment), so
 * the customer pays without leaving tradepals.co. The client component creates
 * the PaymentIntent via the existing `create-payment-intent` edge function and
 * handles every state (payable / paid / refunded / not-found / not-ready).
 */
export default async function PayPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  return <EmbeddedPayment jobId={id} />;
}
