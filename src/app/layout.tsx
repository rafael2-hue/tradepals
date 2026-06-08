import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TradePals — The workflow tool for electricians",
  description:
    "Quote, invoice and certify from your phone. TradePals turns a voice note on site into a customer quote, a paid invoice, and a BS 7671 certificate. Built for UK electricians.",
  keywords:
    "electrician app, trade business software, AI quotes, voice invoicing, BS 7671 certificate app, UK trades, customer quote link",
  openGraph: {
    title: "TradePals — The workflow tool for electricians",
    description:
      "Quote, invoice and certify by voice, on site. The paperwork is done before you leave the driveway.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
