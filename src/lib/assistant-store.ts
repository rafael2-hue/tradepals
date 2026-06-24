/**
 * Hybrid conversation store for the AI assistant (WEB-167).
 *
 * Composes the local cache (assistant-history.ts, WEB-161) with the server store
 * (history-actions.ts). The split:
 *   • Writes are optimistic + local-first — persist to localStorage now (instant,
 *     offline-safe) and mirror to the server in the background.
 *   • Reads are read-through — the server is the source of truth when reachable
 *     (that's what makes history cross-device), with the local cache as the
 *     fallback while offline or before this backend is deployed.
 *
 * If the server store is unavailable (not signed in, tables not deployed yet,
 * transient error) every server call returns ok:false and we transparently use
 * the local cache — so the WEB-161 behaviour never regresses.
 */

import {
  listConversations as localList,
  loadConversation as localLoad,
  saveConversation as localSave,
  deleteConversation as localDelete,
  setTitle as localSetTitle,
  newConversationId,
  type Conversation,
  type ConversationMeta,
  type StoredMsg,
} from "./assistant-history";
import {
  dbListConversations,
  dbLoadConversation,
  dbSaveConversation,
  dbDeleteConversation,
  dbRenameConversation,
} from "@/app/dashboard/assistant/history-actions";

export { newConversationId };
export type { Conversation, ConversationMeta, StoredMsg };

const ignore = () => {};

/** Cheap synchronous local read — for the frequent per-turn list refresh. */
export function listLocalConversations(userId: string): ConversationMeta[] {
  return localList(userId);
}

/** Optimistic write: persist locally now, mirror to the server in the background. */
export function saveConversation(userId: string, id: string, messages: StoredMsg[]): ConversationMeta[] {
  const metas = localSave(userId, id, messages);
  void dbSaveConversation(id, messages).catch(ignore);
  return metas;
}

export function deleteConversation(userId: string, id: string): ConversationMeta[] {
  const metas = localDelete(userId, id);
  void dbDeleteConversation(id).catch(ignore);
  return metas;
}

/** Set a conversation's title (the AI title, WEB-168) — local now, server mirror
 *  in the background. Returns the refreshed local meta list. */
export function renameConversation(userId: string, id: string, title: string): ConversationMeta[] {
  const metas = localSetTitle(userId, id, title);
  void dbRenameConversation(id, title).catch(ignore);
  return metas;
}

/**
 * Read-through list. When the server is reachable it's authoritative (cross-device
 * history); any local-only threads are seeded up to it (first-sync migration) and
 * folded into the returned union so nothing disappears on either side. Falls back
 * to the local cache when the server is unavailable.
 */
export async function listConversations(userId: string): Promise<ConversationMeta[]> {
  const local = localList(userId);
  let res: Awaited<ReturnType<typeof dbListConversations>>;
  try {
    res = await dbListConversations();
  } catch {
    return local;
  }
  if (!res.ok) return local;

  const dbIds = new Set(res.conversations.map((c) => c.id));
  for (const m of local) {
    if (!dbIds.has(m.id)) {
      const conv = localLoad(userId, m.id);
      if (conv && conv.messages.length) void dbSaveConversation(m.id, conv.messages).catch(ignore);
    }
  }

  const byId = new Map<string, ConversationMeta>();
  for (const c of res.conversations) byId.set(c.id, c);
  for (const m of local) if (!byId.has(m.id)) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Read-through one thread: server first (cached locally for offline), else local. */
export async function loadConversation(userId: string, id: string): Promise<Conversation | null> {
  try {
    const res = await dbLoadConversation(id);
    if (res.ok && res.conversation && res.conversation.messages.length) {
      localSave(userId, id, res.conversation.messages); // refresh the local cache
      return localLoad(userId, id);
    }
  } catch {
    /* fall through to local */
  }
  return localLoad(userId, id);
}
