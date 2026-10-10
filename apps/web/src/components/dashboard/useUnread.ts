"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { INBOX_UNREAD_EVENT, lastInboxEmailUnread, type InboxUnreadDetail } from "@/lib/inbox-events";

/**
 * The unread count behind every bell: this user's unread notifications (job notes,
 * replies, project comments, assignments — WEB-268) plus unread email (read by the
 * sidebar nav on load, and by the Inbox). Re-counted on every navigation and whenever
 * the Inbox signals a change, so the badge clears as things are read. The panel
 * (getNotificationsFeed) lists the same things.
 */
export function useUnread(): number {
  const pathname = usePathname();
  const [notes, setNotes] = useState(0);
  const [email, setEmail] = useState(() => lastInboxEmailUnread() ?? 0);
  const refetch = useCallback(async () => {
    const supabase = createClient();
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    setNotes(count ?? 0);
  }, []);
  useEffect(() => {
    void refetch();
  }, [pathname, refetch]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<InboxUnreadDetail>).detail;
      void refetch();
      if (d && typeof d.emailUnread === "number") setEmail(d.emailUnread);
    };
    window.addEventListener(INBOX_UNREAD_EVENT, on);
    return () => window.removeEventListener(INBOX_UNREAD_EVENT, on);
  }, [refetch]);
  return notes + email;
}
