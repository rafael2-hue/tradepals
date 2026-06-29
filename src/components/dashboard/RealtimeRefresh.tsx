"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type RealtimeSub = { table: string; filter?: string };

let seq = 0;

/**
 * Realtime live-refresh (WEB-270). Drop into any server page; it subscribes to the
 * given tables' `postgres_changes` and `router.refresh()`es on change, so edits made
 * by other users (or another tab) appear within ~1s with no manual reload. Renders
 * nothing. RLS scopes which change events a user receives, so this only ever surfaces
 * rows the viewer can already read. `filter` is PostgREST syntax, e.g. `id=eq.<uuid>`.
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
    const channel = supabase.channel(`rt-${++seq}`);
    for (const s of subs) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: s.table, ...(s.filter ? { filter: s.filter } : {}) },
        () => refresh.current(),
      );
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // Re-subscribe only when the table/filter set changes (key), not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
