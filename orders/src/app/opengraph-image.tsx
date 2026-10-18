import { ImageResponse } from "next/og";
import { PRODUCT_NAME } from "@/lib/brand";

// The picture a link to the site shows in email, LinkedIn and Slack previews.
export const alt = "Automatic orders for trade wholesalers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#0d0d0d" }}>
        <div style={{ fontSize: 34, fontWeight: 700 }}>{PRODUCT_NAME}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Automatic orders for trade wholesalers</div>
          <div style={{ marginTop: 30, fontSize: 32, color: "#57606b" }}>Every paid contractor invoice becomes an order at your branch, ready to collect.</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: "#0066cc" }}>Book a demo</div>
      </div>
    ),
    size,
  );
}
