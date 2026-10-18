import { ImageResponse } from "next/og";
import { PRODUCT_NAME } from "@/lib/brand";

// The picture a link to the site shows in email, LinkedIn and Slack previews.
export const alt = "When your trade customers get paid, you get the order";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#0d0d0d" }}>
        <div style={{ fontSize: 34, fontWeight: 700 }}>{PRODUCT_NAME}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>When your trade customers get paid, you get the order.</div>
          <div style={{ marginTop: 30, fontSize: 32, color: "#57606b" }}>Paid invoices become orders at your branch, matched to your codes.</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: "#0066cc" }}>Book a 15-minute demo</div>
      </div>
    ),
    size,
  );
}
