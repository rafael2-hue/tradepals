/**
 * Local persistence for the AI assistant's conversations (WEB-161).
 *
 * Stores every conversation in localStorage, scoped per signed-in user, so chats
 * survive panel close/reopen + page reload and the history switcher can list and
 * reopen past threads. "New conversation" starts a fresh thread and KEEPS the old
 * one here — nothing is ever auto-deleted.
 *
 * Cross-device sync (the `assistant_conversations` / `assistant_messages` backend
 * with RLS, tied to SPT-394) is a follow-up; this client store is intentionally
 * shaped — same {role,text} turns, same conversation list — so it can swap onto
 * server actions later without touching the UI.
 */

export type StoredRole = "user" | "assistant";
export type StoredMsg = { role: StoredRole; text: string };
export type Conversation = {
  id: string;
  title: string;
  messages: StoredMsg[];
  createdAt: number;
  updatedAt: number;
};
export type ConversationMeta = { id: string; title: string; updatedAt: number };

const VERSION = 1;
const MAX_CONVERSATIONS = 40; // bound localStorage; oldest trimmed first
const MAX_MESSAGES = 200; // per conversation
const TITLE_MAX = 48;

/** The untitled placeholder. A title differing from this is "real" (first-message
 *  or AI, WEB-168) and is kept sticky across saves. */
export const DEFAULT_TITLE = "New conversation";

const keyFor = (userId: string) => `tradepals:assistant:v${VERSION}:${userId || "anon"}`;

/** A fresh conversation id. Random/uuid is fine in app code (not a workflow script). */
export function newConversationId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

/** Title = first non-empty user line, single-spaced and clamped. */
function deriveTitle(messages: StoredMsg[]): string {
  const first = messages.find((m) => m.role === "user" && m.text.trim());
  const raw = (first?.text ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return DEFAULT_TITLE;
  return raw.length > TITLE_MAX ? `${raw.slice(0, TITLE_MAX - 1).trimEnd()}…` : raw;
}

function readAll(userId: string): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Conversation[]).filter(
      (c) => c && typeof c.id === "string" && Array.isArray(c.messages),
    );
  } catch {
    return [];
  }
}

function writeAll(userId: string, convos: Conversation[]) {
  if (typeof window === "undefined") return;
  try {
    const trimmed = [...convos].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
    window.localStorage.setItem(keyFor(userId), JSON.stringify(trimmed));
  } catch {
    /* quota / unavailable — best effort, never throw into the UI */
  }
}

/** Past conversations, most-recently-updated first (metadata only — for the switcher). */
export function listConversations(userId: string): ConversationMeta[] {
  return readAll(userId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
}

export function loadConversation(userId: string, id: string): Conversation | null {
  return readAll(userId).find((c) => c.id === id) ?? null;
}

/**
 * Upsert a conversation from its current messages. Empty conversations aren't
 * stored (and are removed if they emptied), so blank threads never clutter the
 * switcher. Returns the refreshed meta list so the dock can re-render in one step.
 */
export function saveConversation(userId: string, id: string, messages: StoredMsg[]): ConversationMeta[] {
  const clean: StoredMsg[] = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, text: m.text }));

  const all = readAll(userId);
  const without = all.filter((c) => c.id !== id);

  if (clean.length === 0) {
    writeAll(userId, without);
    return listConversations(userId);
  }

  const existing = all.find((c) => c.id === id);
  const now = Date.now();
  // Keep an already-set non-default title (e.g. the AI title, WEB-168); only
  // derive from the first message to seed a brand-new thread.
  const title = existing?.title && existing.title !== DEFAULT_TITLE ? existing.title : deriveTitle(clean);
  const next: Conversation = {
    id,
    title,
    messages: clean,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  writeAll(userId, [next, ...without]);
  return listConversations(userId);
}

/** Set a conversation's title in place (no message change, no reorder). Used for
 *  the AI/explicit title (WEB-168). */
export function setTitle(userId: string, id: string, title: string): ConversationMeta[] {
  const clean = title.replace(/\s+/g, " ").trim();
  const all = readAll(userId);
  const conv = all.find((c) => c.id === id);
  if (!conv || !clean) return listConversations(userId);
  conv.title = clean.length > TITLE_MAX ? `${clean.slice(0, TITLE_MAX - 1).trimEnd()}…` : clean;
  writeAll(userId, all);
  return listConversations(userId);
}

/** Explicit, user-initiated removal (the trash control) — never called automatically. */
export function deleteConversation(userId: string, id: string): ConversationMeta[] {
  writeAll(userId, readAll(userId).filter((c) => c.id !== id));
  return listConversations(userId);
}
