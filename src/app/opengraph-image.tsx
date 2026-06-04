import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "TradePals — The voice-first business assistant for UK trades";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #0a0a0a 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "flex-start",
          padding: "80px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "40px" }}>
          <svg
            width="64"
            height="64"
            viewBox="0 0 120 120"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="120" height="120" rx="26" fill="#0D0D0D" />
            <circle cx="50" cy="50" r="24" fill="#FFFFFF" />
            <circle cx="70" cy="70" r="24" fill="#FFFFFF" />
            <path d="M 73.71 46.29 A 24 24 0 0 1 46.29 73.71 A 24 24 0 0 1 73.71 46.29 Z" fill="#007AFF" />
          </svg>
          <span style={{ fontSize: "32px", fontWeight: 700, color: "white" }}>
            TradePals
          </span>
        </div>
        <div
          style={{
            fontSize: "64px",
            fontWeight: 800,
            color: "white",
            lineHeight: 1.05,
            maxWidth: "900px",
            letterSpacing: "-0.02em",
          }}
        >
          Talk to your phone.
          <br />
          Run your business.
        </div>
        <div
          style={{
            fontSize: "22px",
            color: "rgba(255,255,255,0.55)",
            marginTop: "24px",
            maxWidth: "700px",
            lineHeight: 1.45,
          }}
        >
          Voice-first AI for UK electricians, plumbers and HVAC. Quote, invoice, certify — or pass it on and earn 10%. Everyone earns.
        </div>
      </div>
    ),
    { ...size }
  );
}
