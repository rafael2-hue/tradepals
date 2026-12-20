import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PostHogProvider } from "@/components/PostHogProvider";
import { SignupConversion } from "@/components/SignupConversion";
import { GOOGLE_ADS_ID } from "@/lib/analytics/signup-conversion";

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
      <head>
        {/* Google Tag Manager (GTM-TPL72GBF) and the Google Ads Google tag (sign-up conversion). */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TPL72GBF" />
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GOOGLE_ADS_ID}');`,
          }}
        />
        {/* Apply the saved/system theme before paint — no flash of the wrong theme (WEB-144). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{if(!/^\\/(dashboard|login|signup|onboarding|forgot-password)/.test(location.pathname))return;var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();",
          }}
        />
      </head>
      <body className="bg-paper font-sans text-ink antialiased">
        <PostHogProvider>{children}</PostHogProvider>
        <SignupConversion />
      </body>
    </html>
  );
}
