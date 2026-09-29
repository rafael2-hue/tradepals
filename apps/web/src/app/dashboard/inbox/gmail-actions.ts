"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Web → Gmail edge functions (WEB-171). Thin server actions that invoke the
 * shared backend's gmail-* functions (SPT-443/455) with the signed-in user's
 * session, so RLS + the server-side tokens stay where they belong (WEB-16). The
 * web never sees a token — it only gets normalized emails back.
 */
export type GmailMsg = {
  id: string;
  threadId: string;
  from: string;
  to: string; // recipient(s) — Sent folder display (WEB-192)
  subject: string;
  date: string;
  snippet: string;
  body: string;
  bodyHtml: string; // raw HTML body (WEB-184); sanitised + rendered web-side
  unread: boolean;
  starred: boolean; // WEB-186
  attachments: GmailAttachment[]; // WEB-189
};

export type GmailAttachment = { filename: string; mimeType: string; size: number; attachmentId: string };

export type GmailAction = "read" | "unread" | "archive" | "trash" | "star" | "unstar";

async function invoke(name: string, body?: Record<string, unknown>) {
  const supabase = await createClient();
  return supabase.functions.invoke(name, body ? { body } : {});
}

/** Start the Gmail OAuth connect; returns the Google consent URL to redirect to. */
export async function gmailConnectUrl(ret: string): Promise<{ ok: boolean; url?: string; error?: string }> {
  const { data, error } = await invoke("gmail-auth-url", { ret });
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as { ok?: boolean; url?: string; error?: string };
  if (d.ok === false || !d.url) return { ok: false, error: d.error ?? "no_url" };
  return { ok: true, url: d.url };
}

/**
 * Inbox list (normalized emails) for the connected Gmail account; `q` is a Gmail search
 * (WEB-191) — default in:inbox. `pageToken` walks the mailbox back a page for "load older"
 * (WEB-421); the returned `nextPageToken` is the cursor for the next (older) page, or null
 * at the end. The Gmail pagination cursor is opaque — OAuth tokens stay server-side (WEB-16).
 */
export async function listGmail(
  q?: string,
  pageToken?: string,
): Promise<{ ok: boolean; error?: string; account?: string | null; messages?: GmailMsg[]; nextPageToken?: string | null }> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (pageToken) params.set("pageToken", pageToken);
  const qs = params.toString();
  const { data, error } = await invoke(qs ? `gmail-messages?${qs}` : "gmail-messages");
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as {
    ok?: boolean;
    error?: string;
    account?: string | null;
    messages?: GmailMsg[];
    nextPageToken?: string | null;
  };
  if (d.ok === false) return { ok: false, error: d.error ?? "error" };
  return { ok: true, account: d.account ?? null, messages: d.messages ?? [], nextPageToken: d.nextPageToken ?? null };
}

/** Full thread (oldest → newest) for the conversation pane. */
export async function getGmailThread(
  threadId: string,
): Promise<{ ok: boolean; error?: string; messages?: GmailMsg[] }> {
  const { data, error } = await invoke(`gmail-messages?threadId=${encodeURIComponent(threadId)}`);
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as { ok?: boolean; error?: string; messages?: GmailMsg[] };
  if (d.ok === false) return { ok: false, error: d.error ?? "error" };
  return { ok: true, messages: d.messages ?? [] };
}

/** Send a reply on a thread, as the electrician's own address. */
export async function sendGmail(payload: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  sourceMessageId?: string;
  attachments?: { filename: string; mimeType: string; content: string }[]; // WEB-189
}): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await invoke("gmail-send", payload);
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as { ok?: boolean; error?: string };
  if (d.ok === false) return { ok: false, error: d.error ?? "error" };
  return { ok: true };
}

/** Apply a mailbox action (read/unread/archive/trash/star/unstar) to message ids — single or bulk (WEB-186). */
export async function modifyGmail(ids: string[], action: GmailAction): Promise<{ ok: boolean; error?: string }> {
  if (!ids.length) return { ok: true };
  const { data, error } = await invoke("gmail-modify", { ids, action });
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as { ok?: boolean; error?: string };
  if (d.ok === false) return { ok: false, error: d.error ?? "error" };
  return { ok: true };
}

/** Fetch a single attachment's bytes (base64url) for download (WEB-189). */
export async function getGmailAttachment(
  messageId: string,
  attachmentId: string,
): Promise<{ ok: boolean; data?: string; error?: string }> {
  const { data, error } = await invoke("gmail-attachment", { messageId, attachmentId });
  if (error) return { ok: false, error: "request_failed" };
  const d = (data ?? {}) as { ok?: boolean; data?: string; error?: string };
  if (d.ok === false) return { ok: false, error: d.error ?? "error" };
  return { ok: true, data: d.data ?? "" };
}
