import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payment received — TradePals",
  description: "Your TradePals invoice has been paid.",
  robots: { index: false, follow: false },
};

export default function PayDonePage() {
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
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: "#dcfce7",
            color: "#16a34a",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 24,
            fontWeight: 700,
            marginBottom: 16,
          }}
        >
          ✓
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: "#0d0d0d", marginBottom: 8 }}>
          Payment received
        </h1>
        <p style={{ fontSize: 16, color: "#52525b", lineHeight: 1.5 }}>
          Thanks. Your electrician has been notified — you&apos;ll get a receipt by email
          shortly.
        </p>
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
