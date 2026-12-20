"use client";

// Reports a new account to Google Ads on the first page after it's created (the server sets
// SIGNUP_COOKIE; see lib/analytics/signup-conversion.ts): one Google Ads conversion, plus a
// `sign_up` dataLayer event for GTM. Checks on every route change because sign-up server
// actions navigate client-side.

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { GOOGLE_ADS_SIGNUP_SEND_TO, SIGNUP_COOKIE } from "@/lib/analytics/signup-conversion";

type TagWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

export function SignupConversion() {
  const pathname = usePathname();
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${SIGNUP_COOKIE}=`))) return;
    document.cookie = `${SIGNUP_COOKIE}=; Max-Age=0; path=/`;
    const w = window as unknown as TagWindow;
    const dataLayer = (w.dataLayer = w.dataLayer || []);
    dataLayer.push({ event: "sign_up" });
    // gtag is defined in the root layout's <head>; the fallback queues the same way it does.
    const gtag =
      w.gtag ??
      function () {
        // eslint-disable-next-line prefer-rest-params
        dataLayer.push(arguments);
      };
    gtag("event", "conversion", { send_to: GOOGLE_ADS_SIGNUP_SEND_TO, value: 1.0, currency: "GBP" });
  }, [pathname]);
  return null;
}
