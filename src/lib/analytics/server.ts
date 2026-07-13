// Server-side analytics (WEB-407). The web's business mutations live in "use server" action
// files, so the reliable capture point is the server, not a client button. posthog-node sends
// from there. Use the Supabase user id as distinctId so it lines up with the client identify()
// and funnels connect across web + mobile.
//
// Non-throwing + fire-and-flush: flushAt:1 + await flush() so the event leaves before a
// serverless invocation ends, but a failure never breaks the mutation it's attached to.

import { PostHog } from "posthog-node";
import type { AnalyticsEvent, EventProps } from "./events";

let client: PostHog | null = null;

function ph(): PostHog | null {
  const key = process.env.POSTHOG_KEY ?? process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return null;
  if (!client) {
    client = new PostHog(key, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
    });
  }
  return client;
}

/** Capture a typed business event server-side. `distinctId` should be the Supabase user id for
 *  electrician-side events; for the anonymous Path-B customer flow pass a per-lead id. */
export async function trackServer<E extends AnalyticsEvent>(
  distinctId: string,
  event: E,
  props?: EventProps[E],
): Promise<void> {
  const c = ph();
  if (!c || !distinctId) return;
  try {
    c.capture({ distinctId, event, properties: props });
    await c.flush();
  } catch {
    /* analytics must never break a mutation */
  }
}
