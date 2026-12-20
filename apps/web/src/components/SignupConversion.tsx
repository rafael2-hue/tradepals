"use client";

// Pushes one `sign_up` event to the GTM dataLayer on the first page after a new account is
// created (the server sets SIGNUP_COOKIE; see lib/analytics/signup-conversion.ts). Checks on
// every route change because sign-up server actions navigate client-side.

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SIGNUP_COOKIE } from "@/lib/analytics/signup-conversion";

export function SignupConversion() {
  const pathname = usePathname();
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${SIGNUP_COOKIE}=`))) return;
    document.cookie = `${SIGNUP_COOKIE}=; Max-Age=0; path=/`;
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer = w.dataLayer || []).push({ event: "sign_up" });
  }, [pathname]);
  return null;
}
