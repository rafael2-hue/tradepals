"use client";

// PostHog bootstrap for the whole web app (WEB-407) — wraps the root layout so EVERY surface
// (marketing, Path-B customer quote, and the /dashboard control center) gets pageviews,
// autocapture, and exception capture. Turns web analytics on at all (it was 100% dark).
//
// App Router note: Next doesn't fire a browser navigation on route changes, so we disable
// posthog's built-in pageview and capture $pageview manually on pathname/search changes.

import { useEffect, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";

// Init at module load (client only), before component effects, so the first pageview isn't
// dropped. posthog.init is safe to guard with the __loaded flag.
if (
  typeof window !== "undefined" &&
  process.env.NEXT_PUBLIC_POSTHOG_KEY &&
  !posthog.__loaded // posthog-js's "already initialised" guard, so init runs once
) {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
    capture_pageview: false, // captured manually below for the App Router
    capture_pageleave: true,
    autocapture: true,
    capture_exceptions: true, // error/exception tracking (audit gap #6)
    person_profiles: "identified_only", // anon Path-B customers stay anonymous until identified
  });
}

function PostHogPageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    if (typeof window === "undefined" || !pathname) return;
    let url = window.location.origin + pathname;
    const qs = searchParams?.toString();
    if (qs) url += `?${qs}`;
    posthog.capture("$pageview", { $current_url: url });
  }, [pathname, searchParams]);
  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  return (
    <PHProvider client={posthog}>
      {/* useSearchParams must be under Suspense in the App Router. */}
      <Suspense fallback={null}>
        <PostHogPageview />
      </Suspense>
      {children}
    </PHProvider>
  );
}
