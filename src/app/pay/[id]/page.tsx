import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Pay your invoice — TradePals",
  description: "Pay your TradePals invoice securely.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Params = { id: string };

type MintResponse =
  | { status: "pending"; paymentUrl: string }
  | { status: "paid" }
  | { status: "refunded" }
  | { status: "not_found" }
  | { status: "unsendable"; reason?: string; businessName?: string }
  | { status: "error"; error?: string };

async function mintPaymentLink(jobId: string): Promise<MintResponse> {
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { status: "error", error: "server_misconfigured" };
  }
  const res = await fetch(`${SUPABASE_URL}/functions/v1/mint-payment-link`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ job_id: jobId }),
    cache: "no-store",
  });
  if (res.status === 404) return { status: "not_found" };
  try {
    return (await res.json()) as MintResponse;
  } catch {
    return { status: "error", error: "bad_response" };
  }
}

export default async function PayPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const result = await mintPaymentLink(id);

  if (result.status === "pending") {
    redirect(result.paymentUrl);
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        backgroundColor: "#fafafa",
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <section
        style={{
          maxWidth: 480,
          width: "100%",
          backgroundColor: "#fff",
          borderRadius: 16,
          border: "1px solid #e5e7eb",
          padding: "32px",
          textAlign: "center",
          boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
        }}
      >
        <Status result={result} />
        <p
          style={{
            marginTop: 24,
            fontSize: 13,
            color: "#9ca3af",
          }}
        >
          TradePals · tradepals.co
        </p>
      </section>
    </main>
  );
}

function Status({ result }: { result: MintResponse }) {
  if (result.status === "paid") {
    return (
      <>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
          Already paid
        </h1>
        <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
          This invoice has been settled. No further action needed.
        </p>
      </>
    );
  }
  if (result.status === "refunded") {
    return (
      <>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
          Invoice refunded
        </h1>
        <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
          This payment was refunded. If you think that&apos;s wrong, contact your electrician
          directly — they can resend the invoice from the TradePals app.
        </p>
      </>
    );
  }
  if (result.status === "not_found") {
    return (
      <>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
          Invoice not found
        </h1>
        <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
          We couldn&apos;t find this invoice. The link may be incorrect — ask your electrician
          to send it again.
        </p>
      </>
    );
  }
  if (result.status === "unsendable") {
    // WEB-324 — the electrician hasn't connected their bank yet, so with destination
    // charges there's nowhere for the money to land. Never surface the raw reason —
    // point the customer back to the business (by name if the edge fn gives us one).
    if (result.reason === "payouts_not_ready") {
      const who = result.businessName?.trim() || "the business";
      return (
        <>
          <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
            Payment unavailable
          </h1>
          <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
            This invoice can&apos;t be paid right now — please contact {who} directly.
          </p>
        </>
      );
    }
    return (
      <>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
          Invoice not ready
        </h1>
        <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
          Your electrician hasn&apos;t finalised the invoice amount yet. They&apos;ll resend the
          link once it&apos;s ready.
        </p>
      </>
    );
  }
  return (
    <>
      <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
        Something went wrong
      </h1>
      <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
        We couldn&apos;t open the payment page. Try again in a minute, or ask your electrician
        to resend the invoice from the TradePals app.
      </p>
    </>
  );
}
