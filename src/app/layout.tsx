import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://TradePals.co"),
  title: "TradePals | The voice-first business assistant for UK trades",
  description:
    "Talk to your phone, run your business. Quote it, invoice it, certify it, pass it on. The voice-first AI platform and referral network for UK electricians, plumbers and HVAC pros. Join the waitlist.",
  keywords:
    "trades app UK, electrician app, plumber app, HVAC app, AI quoting, voice quoting, electrical certificates EICR, referral network trades, trade business assistant",
  openGraph: {
    title: "TradePals | The voice-first business assistant for UK trades",
    description:
      "Talk to your phone, run your business. Voice-first quoting, invoicing, certification and a referral network where everyone earns. Join the waitlist.",
    type: "website",
    images: ["/og-image.png"],
    url: "https://TradePals.co",
    siteName: "TradePals",
  },
  twitter: {
    card: "summary_large_image",
    title: "TradePals | The voice-first business assistant for UK trades",
    description:
      "Talk to your phone, run your business. Voice-first quoting, invoicing, certification and a referral network where everyone earns.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
