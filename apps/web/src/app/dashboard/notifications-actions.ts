"use server";

import { getAuthContext } from "@/lib/auth";
import { getInbox, type InboxSource } from "@/lib/inbox";

export type NotificationItem = {
  key: string;
  title: string;
  preview: string;
  when: string;
  source: InboxSource;
  unread: number;
  href: string;
};

/**
 * The notifications panel's Account tab (founder, 9 Oct 2026): the conversations with
 * something unread, newest first, each opening its thread in the Inbox. Built on the
 * Inbox's own read so the two always agree. Signed out (the demo) it's empty.
 */
export async function getNotificationsFeed(): Promise<NotificationItem[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  try {
    const inbox = await getInbox(ctx);
    return inbox.threads
      .filter((t) => t.unreadCount > 0)
      .slice(0, 20)
      .map((t) => {
        const key = `job:${t.jobId}`;
        return {
          key,
          title: t.customer,
          preview: t.preview,
          when: t.lastLabel,
          source: t.lastSource,
          unread: t.unreadCount,
          href: `/dashboard/inbox?open=${encodeURIComponent(key)}`,
        };
      });
  } catch {
    return [];
  }
}
