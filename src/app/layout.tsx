import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SitePilot — AI-Powered Business Platform for Electricians & Plumbers",
  description:
    "SitePilot handles your calls, quotes, invoices, certificates, and scheduling — so you can focus on the job. Built for UK electricians, plumbers, and HVAC engineers.",
  keywords:
    "electrician software, plumber app, HVAC business management, trade business software, AI quotes, AI receptionist, UK trades",
  openGraph: {
    title: "SitePilot — AI-Powered Business Platform for Trades",
    description:
      "Stop losing leads. Stop chasing payments. SitePilot runs your business while you're on the tools.",
    type: "website",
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
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="bg-white text-slate-900 antialiased"
        style={{ fontFamily: "'Inter', sans-serif" }}
      >
        {children}
      </body>
    </html>
  );
}
