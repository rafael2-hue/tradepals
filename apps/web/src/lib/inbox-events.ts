/**
 * Client-safe signal (WEB-182) — fired whenever the Inbox's unread totals change
 * (email loaded/refreshed, a thread read, a reply sent, notes marked read) so the
 * sidebar nav badge updates without a full reload. Kept in its own module (no
 * server-only imports) so both the Inbox (client) and the nav (client) can import it.
 */
export const INBOX_UNREAD_EVENT = "inbox:unread-changed";

export type InboxUnreadDetail = { emailUnread: number };

/** The last email-unread count anyone reported, so a bell that mounts later (the phone
 *  menu's) starts from it instead of 0. */
let lastEmailUnread: number | null = null;
export function lastInboxEmailUnread(): number | null {
  return lastEmailUnread;
}

/** Dispatch the unread-changed event with the current email-unread count. */
export function signalInboxUnread(emailUnread: number) {
  if (typeof window === "undefined") return;
  lastEmailUnread = emailUnread;
  window.dispatchEvent(new CustomEvent<InboxUnreadDetail>(INBOX_UNREAD_EVENT, { detail: { emailUnread } }));
}
