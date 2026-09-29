"use client";

/**
 * WEB-137 — branded embedded invoice payment.
 *
 * Replaces the old 302-hop to Stripe-hosted Checkout with an embedded Stripe
 * Payment Element on a branded, on-site page, so the customer never leaves
 * tradepals.co.
 *
 * How it works:
 *  - The PaymentIntent is created by the EXISTING `create-payment-intent` edge
 *    function (no new backend). We call it DIRECTLY from the browser — not from
 *    the Next server — on purpose: that function is IP rate-limited
 *    (SPT-275, 5/30s per `cf-connecting-ip`). A server-side call would bucket
 *    every customer under Vercel's egress IP and 429 real payers; a direct
 *    browser call keys the limit on each customer's own IP. Its CORS allows
 *    `https://tradepals.co`, which is where the real /pay/<id> links live.
 *  - Payment confirmation still flows through the Stripe webhook exactly as
 *    before — this page never marks anything paid. On success Stripe returns to
 *    our own /pay/<id>/done page.
 *
 * This page stays LIGHT regardless of the viewer's theme (print-artifact rule).
 *
 * Branding note: the electrician's logo/name render when the edge function
 * returns `businessName`/`logoUrl`. Anonymous callers cannot read `jobs` or the
 * base `electricians` table (RLS), so the web has no other way to resolve them
 * from a job id. Until that additive field ships, the page falls back to a
 * neutral TradePals-branded shell.
 */

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { loadStripe, type Stripe, type Appearance } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

// Memoise the Stripe.js loader at module scope (loadStripe must not run per render).
let stripePromise: Promise<Stripe | null> | null = null;
function getStripe(): Promise<Stripe | null> | null {
  if (!PUBLISHABLE_KEY) return null;
  if (!stripePromise) stripePromise = loadStripe(PUBLISHABLE_KEY);
  return stripePromise;
}

// ---- Light, self-contained palette (matches the existing /pay pages) ----
const C = {
  pageBg: "#fafafa",
  card: "#ffffff",
  border: "#e5e7eb",
  ink: "#0d0d0d",
  muted: "#52525b",
  faint: "#9ca3af",
  blue: "#007AFF",
  blueHover: "#0063cc",
  danger: "#dc2626",
  dangerBg: "#fef2f2",
  logoBg: "#f4f4f5",
} as const;

const FONT =
  "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

type IntentState =
  | { kind: "loading" }
  | {
      kind: "ready";
      clientSecret: string;
      businessName: string | null;
      logoUrl: string | null;
    }
  | { kind: "paid" }
  | { kind: "refunded" }
  | { kind: "not_found" }
  | { kind: "not_ready" }
  | { kind: "unsendable" }
  | { kind: "busy" }
  | { kind: "misconfigured" }
  | { kind: "error" };

function formatMoney(pence: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(pence / 100);
  } catch {
    return `£${(pence / 100).toFixed(2)}`;
  }
}

export default function EmbeddedPayment({ jobId }: { jobId: string }) {
  const [state, setState] = useState<IntentState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!PUBLISHABLE_KEY) {
        setState({ kind: "misconfigured" });
        return;
      }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) {
        setState({ kind: "misconfigured" });
        return;
      }

      try {
        const res = await fetch(`${url}/functions/v1/create-payment-intent`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: key,
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({ job_id: jobId }),
        });

        let body: Record<string, unknown> | null = null;
        try {
          body = (await res.json()) as Record<string, unknown>;
        } catch {
          body = null;
        }
        if (cancelled) return;

        const clientSecret =
          body && typeof body.clientSecret === "string" ? body.clientSecret : null;

        if (res.ok && clientSecret) {
          setState({
            kind: "ready",
            clientSecret,
            businessName:
              body && typeof body.businessName === "string"
                ? body.businessName
                : null,
            logoUrl:
              body && typeof body.logoUrl === "string" ? body.logoUrl : null,
          });
          return;
        }

        const errText = String((body && body.error) ?? "").toLowerCase();
        const code = String((body && body.code) ?? "");

        if (res.status === 404) setState({ kind: "not_found" });
        else if (res.status === 429) setState({ kind: "busy" });
        else if (res.status === 409 && errText.includes("refund"))
          setState({ kind: "refunded" });
        else if (res.status === 409) setState({ kind: "paid" });
        else if (code === "payouts_not_ready") setState({ kind: "unsendable" });
        else if (res.status === 400) setState({ kind: "not_ready" });
        else setState({ kind: "error" });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        {state.kind === "loading" ? (
          <LoadingCard />
        ) : state.kind === "ready" ? (
          <ElementsPayment
            jobId={jobId}
            clientSecret={state.clientSecret}
            businessName={state.businessName}
            logoUrl={state.logoUrl}
          />
        ) : (
          <StatusScreen state={state} />
        )}
        <p style={styles.footer}>TradePals · tradepals.co</p>
      </section>
    </main>
  );
}

function ElementsPayment({
  jobId,
  clientSecret,
  businessName,
  logoUrl,
}: {
  jobId: string;
  clientSecret: string;
  businessName: string | null;
  logoUrl: string | null;
}) {
  const stripePromiseRef = getStripe();

  const appearance: Appearance = useMemo(
    () => ({
      theme: "stripe",
      variables: {
        colorPrimary: C.blue,
        colorText: C.ink,
        colorTextSecondary: C.muted,
        colorDanger: C.danger,
        borderRadius: "8px",
        fontFamily: FONT,
        spacingUnit: "4px",
      },
    }),
    [],
  );

  if (!stripePromiseRef) {
    return <StatusScreen state={{ kind: "misconfigured" }} />;
  }

  return (
    <Elements stripe={stripePromiseRef} options={{ clientSecret, appearance }}>
      <CheckoutForm
        jobId={jobId}
        clientSecret={clientSecret}
        businessName={businessName}
        logoUrl={logoUrl}
      />
    </Elements>
  );
}

function CheckoutForm({
  jobId,
  clientSecret,
  businessName,
  logoUrl,
}: {
  jobId: string;
  clientSecret: string;
  businessName: string | null;
  logoUrl: string | null;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [amount, setAmount] = useState<{ value: number; currency: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pull the (server-derived) amount straight from the PaymentIntent so the
  // summary always matches what Stripe will actually charge.
  useEffect(() => {
    if (!stripe) return;
    let cancelled = false;
    stripe
      .retrievePaymentIntent(clientSecret)
      .then(({ paymentIntent }) => {
        if (cancelled || !paymentIntent) return;
        if (typeof paymentIntent.amount === "number") {
          setAmount({
            value: paymentIntent.amount,
            currency: paymentIntent.currency ?? "gbp",
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stripe, clientSecret]);

  const amountLabel = amount ? formatMoney(amount.value, amount.currency) : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/pay/${jobId}/done`,
      },
    });

    // If we reach here, confirmation failed (validation / declined card /
    // network). On success Stripe navigates to the return_url above.
    if (confirmError) {
      setError(
        confirmError.message ??
          "We couldn't complete the payment. Please check your details and try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <BrandHeader businessName={businessName} logoUrl={logoUrl} />

      <div style={styles.amountBlock}>
        <span style={styles.amountLabel}>Amount due</span>
        <span style={styles.amountValue}>{amountLabel ?? "—"}</span>
      </div>

      <div style={{ marginTop: 20 }}>
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      {error ? <p style={styles.errorBox}>{error}</p> : null}

      <button
        type="submit"
        disabled={!stripe || submitting}
        style={{
          ...styles.payButton,
          opacity: !stripe || submitting ? 0.6 : 1,
          cursor: !stripe || submitting ? "default" : "pointer",
        }}
        onMouseOver={(e) => {
          if (stripe && !submitting)
            e.currentTarget.style.backgroundColor = C.blueHover;
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.backgroundColor = C.blue;
        }}
      >
        {submitting ? "Processing…" : amountLabel ? `Pay ${amountLabel}` : "Pay now"}
      </button>

      <p style={styles.secure}>
        <LockGlyph /> Payments are secure and encrypted, powered by Stripe.
      </p>
    </form>
  );
}

function BrandHeader({
  businessName,
  logoUrl,
}: {
  businessName: string | null;
  logoUrl: string | null;
}) {
  const initial = (businessName?.[0] || "T").toUpperCase();
  return (
    <div style={styles.brandRow}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={businessName ?? "TradePals"}
          style={styles.logoImg}
        />
      ) : (
        <div style={styles.logoFallback}>{initial}</div>
      )}
      <div>
        <div style={styles.brandName}>{businessName ?? "Pay your invoice"}</div>
        <div style={styles.brandSub}>
          {businessName ? "Secure invoice payment" : "Powered by TradePals"}
        </div>
      </div>
    </div>
  );
}

function LoadingCard() {
  return (
    <div style={{ textAlign: "center", padding: "24px 0" }}>
      <div style={styles.spinner} aria-label="Loading" />
      <p style={{ marginTop: 16, fontSize: 15, color: C.muted }}>
        Loading your invoice…
      </p>
      <style>{spinnerKeyframes}</style>
    </div>
  );
}

function StatusScreen({
  state,
}: {
  state: Exclude<IntentState, { kind: "loading" } | { kind: "ready" }>;
}) {
  const copy: Record<typeof state.kind, { title: string; body: string }> = {
    paid: {
      title: "Already paid",
      body: "This invoice has been settled. No further action needed.",
    },
    refunded: {
      title: "Invoice refunded",
      body: "This payment was refunded. If you think that's wrong, contact your electrician directly — they can resend the invoice from the TradePals app.",
    },
    not_found: {
      title: "Invoice not found",
      body: "We couldn't find this invoice. The link may be incorrect — ask your electrician to send it again.",
    },
    not_ready: {
      title: "Invoice not ready",
      body: "Your electrician hasn't finalised the invoice amount yet. They'll resend the link once it's ready.",
    },
    unsendable: {
      title: "Invoice not ready",
      body: "Your electrician needs to finish setting up payments before this invoice can be paid. They'll resend the link once it's ready.",
    },
    busy: {
      title: "One moment",
      body: "We're a little busy right now. Please refresh this page in a few seconds to try again.",
    },
    misconfigured: {
      title: "Payments unavailable",
      body: "Card payments are temporarily unavailable. Please try again shortly, or ask your electrician to resend the invoice.",
    },
    error: {
      title: "Something went wrong",
      body: "We couldn't open the payment page. Try again in a minute, or ask your electrician to resend the invoice from the TradePals app.",
    },
  };

  const { title, body } = copy[state.kind];
  return (
    <div style={{ textAlign: "center" }}>
      <h1 style={styles.statusTitle}>{title}</h1>
      <p style={styles.statusBody}>{body}</p>
    </div>
  );
}

function LockGlyph() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      style={{ display: "inline-block", verticalAlign: "-1px", marginRight: 5 }}
      aria-hidden="true"
    >
      <rect x="4" y="10" width="16" height="11" rx="2" fill={C.faint} />
      <path
        d="M8 10V7a4 4 0 1 1 8 0v3"
        stroke={C.faint}
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}

const spinnerKeyframes = `@keyframes tp-spin { to { transform: rotate(360deg); } }`;

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    backgroundColor: C.pageBg,
    fontFamily: FONT,
  },
  card: {
    maxWidth: 460,
    width: "100%",
    backgroundColor: C.card,
    borderRadius: 16,
    border: `1px solid ${C.border}`,
    padding: "28px",
    boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 28px rgba(0,0,0,0.05)",
  },
  footer: {
    marginTop: 24,
    fontSize: 13,
    color: C.faint,
    textAlign: "center",
  },
  brandRow: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 22,
  },
  logoImg: {
    height: 48,
    width: 48,
    borderRadius: 24,
    objectFit: "cover",
    backgroundColor: C.logoBg,
    flexShrink: 0,
  },
  logoFallback: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: C.ink,
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 20,
    fontWeight: 600,
    flexShrink: 0,
  },
  brandName: {
    fontSize: 17,
    fontWeight: 600,
    color: C.ink,
    lineHeight: 1.2,
  },
  brandSub: {
    marginTop: 2,
    fontSize: 13,
    color: C.faint,
  },
  amountBlock: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    padding: "14px 16px",
    borderRadius: 12,
    backgroundColor: "#f9fafb",
    border: `1px solid ${C.border}`,
  },
  amountLabel: {
    fontSize: 14,
    color: C.muted,
    fontWeight: 500,
  },
  amountValue: {
    fontSize: 24,
    fontWeight: 600,
    color: C.ink,
    letterSpacing: "-0.01em",
  },
  errorBox: {
    marginTop: 14,
    padding: "10px 12px",
    borderRadius: 8,
    backgroundColor: C.dangerBg,
    color: C.danger,
    fontSize: 13.5,
    lineHeight: 1.4,
  },
  payButton: {
    marginTop: 20,
    width: "100%",
    height: 52,
    border: "none",
    borderRadius: 12,
    backgroundColor: C.blue,
    color: "#ffffff",
    fontSize: 16,
    fontWeight: 600,
    fontFamily: FONT,
    transition: "background-color 150ms ease, opacity 150ms ease",
  },
  secure: {
    marginTop: 14,
    fontSize: 12.5,
    color: C.faint,
    textAlign: "center",
  },
  statusTitle: {
    fontSize: 24,
    fontWeight: 600,
    color: C.ink,
    marginBottom: 8,
  },
  statusBody: {
    fontSize: 16,
    color: C.muted,
    lineHeight: 1.5,
  },
  spinner: {
    width: 28,
    height: 28,
    margin: "0 auto",
    borderRadius: "50%",
    border: `3px solid ${C.border}`,
    borderTopColor: C.blue,
    animation: "tp-spin 0.7s linear infinite",
  },
};
