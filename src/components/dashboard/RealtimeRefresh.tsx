"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type RealtimeSub = { table: string; filter?: string };

let seq = 0;

// Trailing-debounce window: coalesce a burst of postgres_changes (a webhook
// flipping several job fields, a bulk assign, a paired note+event write) into a
// SINGLE router.refresh() once the burst goes quiet, instead of firing many
// overlapping server round-trips.
const REFRESH_DEBOUNCE_MS = 350;
// Backoff before rebuilding a channel that errored / timed out / closed, so a
// persistently unhealthy socket doesn't spin in a tight resubscribe loop.
const RECONNECT_DELAY_MS = 2000;

/**
 * Realtime live-refresh (WEB-270; hardened WEB-334). Drop into any server page;
 * it subscribes to the given tables' `postgres_changes` and `router.refresh()`es
 * on change, so edits made by other users (or another tab) appear within ~1s with
 * no manual reload. Renders nothing. RLS scopes which change events a user
 * receives, so this only ever surfaces rows the viewer can already read. `filter`
 * is PostgREST syntax, e.g. `id=eq.<uuid>`.
 *
 * Hardening (WEB-334):
 * - refreshes are trailing-debounced so a burst of events is one round-trip;
 * - the channel watches its subscribe status and re-subscribes after a drop
 *   (`CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED` — e.g. a backgrounded tab or an auth
 *   token refresh killing the socket) instead of silently going dead until a full
 *   reload. Mirrors the status-callback pattern mobile uses in useJobsRealtime.ts.
 */
export default function RealtimeRefresh({ subs }: { subs: RealtimeSub[] }) {
  const router = useRouter();
  const refresh = useRef<() => void>(() => router.refresh());
  refresh.current = () => router.refresh();
  // Stable key from the subscription set — re-subscribe only when it actually changes.
  const key = subs.map((s) => `${s.table}:${s.filter ?? ""}`).join("|");

  useEffect(() => {
    if (!subs.length) return;
    const supabase = createClient();

    let disposed = false;
    // The channel currently considered active. Status callbacks from any other
    // (superseded / torn-down) channel are ignored via the `ch !== channel` guard
    // below — removeChannel() itself fires a CLOSED, which must not trigger a
    // reconnect.
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let healthy = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    // Trailing debounce: reset on every event; fire one refresh once quiet.
    const scheduleRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        refresh.current();
      }, REFRESH_DEBOUNCE_MS);
    };

    const connect = () => {
      if (disposed) return;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      // Tear down any existing channel before building the next one. Null out
      // `channel` first so the old channel's CLOSED callback reads as stale.
      const prev = channel;
      channel = null;
      healthy = false;
      if (prev) void supabase.removeChannel(prev);

      const ch = supabase.channel(`rt-${++seq}`);
      for (const s of subs) {
        ch.on(
          "postgres_changes",
          { event: "*", schema: "public", table: s.table, ...(s.filter ? { filter: s.filter } : {}) },
          () => scheduleRefresh(),
        );
      }
      channel = ch;
      // `status` typed as string (like mobile) widens the callback param and
      // allows plain string comparisons against the subscribe states.
      ch.subscribe((status: string) => {
        if (disposed || ch !== channel) return; // stale / superseded channel
        if (status === "SUBSCRIBED") {
          healthy = true;
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          healthy = false;
          if (reconnectTimer) return; // reconnect already scheduled
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, RECONNECT_DELAY_MS);
        }
      });
    };

    // Coming back to the foreground: a socket dropped while backgrounded may not
    // have re-fired a status yet, and we may have missed events. Refresh to catch
    // up, and rebuild the channel if it's no longer healthy.
    const onVisibility = () => {
      if (disposed || document.visibilityState !== "visible") return;
      scheduleRefresh();
      if (!healthy && !reconnectTimer) connect();
    };
    document.addEventListener("visibilitychange", onVisibility);

    connect();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (debounceTimer) clearTimeout(debounceTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const prev = channel;
      channel = null;
      if (prev) void supabase.removeChannel(prev);
    };
    // Re-subscribe only when the table/filter set changes (key), not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
