"use client";

// Client-side analytics helpers (WEB-407). Thin, typed, non-throwing wrappers over posthog-js
// so a capture never breaks a UI flow and event/prop names stay consistent.

import posthog from "posthog-js";
import { EVENTS, type AnalyticsEvent, type EventProps } from "./events";

/** Capture a typed business event from a client component (after the action succeeds). */
export function track<E extends AnalyticsEvent>(event: E, props?: EventProps[E]): void {
  if (typeof window === "undefined") return;
  try {
    posthog.capture(EVENTS[event], props);
  } catch {
    /* analytics must never break the app */
  }
}

/** Tie the current browser to a person. MUST be the Supabase auth user id (same key mobile
 *  uses) so web + mobile resolve to one person and funnels don't silently split. */
export function identifyUser(userId: string, props?: Record<string, unknown>): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    posthog.identify(userId, props);
  } catch {
    /* noop */
  }
}

/** Clear the identity on logout so the next (anonymous) session isn't attributed to them. */
export function resetAnalytics(): void {
  if (typeof window === "undefined") return;
  try {
    posthog.reset();
  } catch {
    /* noop */
  }
}
