"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Server store for the assistant's conversation history (WEB-167 — phase 2 of
 * WEB-161). The source of truth so chats sync across devices on the same account;
 * the client keeps a localStorage cache (assistant-history.ts) for instant reads,
 * offline use, and as the fallback while this backend isn't deployed yet.
 *
 * Contract with the client: every call returns a plain result object and NEVER
 * throws raw DB/provider text (WEB-157). `ok:false` means "server store
 * unavailable" (not signed in, tables not deployed, transient error) — the client
 * then trusts its local cache. RLS (assistant_*_owner policies) bounds every read
 * and write to `user_id = auth.uid()`.
 */

export type DbMsg = { role: "user" | "assistant"; text: string };
export type DbConversationMeta = { id: string; title: string; updatedAt: number };
export type DbConversation = DbConversationMeta & { messages: DbMsg[] };

const TITLE_MAX = 48;
const MAX_MESSAGES = 200;

function deriveTitle(messages: DbMsg[]): string {
  const first = messages.find((m) => m.role === "user" && m.text.trim());
  const raw = (first?.text ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return "New conversation";
  return raw.length > TITLE_MAX ? `${raw.slice(0, TITLE_MAX - 1).trimEnd()}…` : raw;
}

const ts = (v: unknown) => {
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? 0 : t;
};

async function session() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, userId: user.id } : null;
}

/** Past conversations (metadata only), most-recently-updated first. */
export async function dbListConversations(): Promise<{ ok: boolean; conversations: DbConversationMeta[] }> {
  try {
    const s = await session();
    if (!s) return { ok: false, conversations: [] };
    const { data, error } = await s.supabase
      .from("assistant_conversations")
      .select("id, title, updated_at")
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) return { ok: false, conversations: [] };
    return {
      ok: true,
      conversations: (data ?? []).map((r) => ({ id: r.id as string, title: r.title as string, updatedAt: ts(r.updated_at) })),
    };
  } catch {
    return { ok: false, conversations: [] };
  }
}

/** One conversation with its ordered messages. */
export async function dbLoadConversation(id: string): Promise<{ ok: boolean; conversation: DbConversation | null }> {
  try {
    const s = await session();
    if (!s || !id) return { ok: false, conversation: null };
    const { data: conv, error: cErr } = await s.supabase
      .from("assistant_conversations")
      .select("id, title, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (cErr) return { ok: false, conversation: null };
    if (!conv) return { ok: true, conversation: null }; // server reachable, just no such row
    const { data: msgs, error: mErr } = await s.supabase
      .from("assistant_messages")
      .select("role, text, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    if (mErr) return { ok: false, conversation: null };
    return {
      ok: true,
      conversation: {
        id: conv.id as string,
        title: conv.title as string,
        updatedAt: ts(conv.updated_at),
        messages: (msgs ?? []).map((m) => ({ role: m.role as "user" | "assistant", text: m.text as string })),
      },
    };
  } catch {
    return { ok: false, conversation: null };
  }
}

/**
 * Upsert a whole thread: the conversation row + its messages. Empty threads are
 * deleted (never stored), mirroring the local store. Messages are replaced
 * wholesale — threads are tiny and the client always sends the full transcript,
 * so this keeps the DB an exact mirror including in-place edits (e.g. an action
 * line going from "I'll create…" to "Created."). Can move to append-only later.
 */
export async function dbSaveConversation(id: string, messages: DbMsg[]): Promise<{ ok: boolean }> {
  try {
    const s = await session();
    if (!s || !id) return { ok: false };
    const clean = (Array.isArray(messages) ? messages : [])
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
      .slice(-MAX_MESSAGES)
      .map((m) => ({ role: m.role, text: m.text }));

    if (clean.length === 0) {
      await s.supabase.from("assistant_conversations").delete().eq("id", id); // cascades messages
      return { ok: true };
    }

    // Bump the existing row's timestamp, or insert it. Title is set ONCE at
    // creation so an AI / explicit title (WEB-168) is never clobbered by a later
    // per-turn save — renames go through dbRenameConversation.
    const now = new Date().toISOString();
    const { data: existing, error: updErr } = await s.supabase
      .from("assistant_conversations")
      .update({ updated_at: now })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (updErr) return { ok: false };
    if (!existing) {
      const { error: insConvErr } = await s.supabase
        .from("assistant_conversations")
        .insert({ id, user_id: s.userId, title: deriveTitle(clean), updated_at: now });
      if (insConvErr) return { ok: false };
    }

    // Replace the message set for this thread.
    await s.supabase.from("assistant_messages").delete().eq("conversation_id", id);
    const rows = clean.map((m) => ({ conversation_id: id, user_id: s.userId, role: m.role, text: m.text }));
    const { error: insErr } = await s.supabase.from("assistant_messages").insert(rows);
    if (insErr) return { ok: false };
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function dbDeleteConversation(id: string): Promise<{ ok: boolean }> {
  try {
    const s = await session();
    if (!s || !id) return { ok: false };
    const { error } = await s.supabase.from("assistant_conversations").delete().eq("id", id);
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}

/** Set a conversation's title (the AI/explicit title — WEB-168). Doesn't touch
 *  updated_at, so a rename never reorders the history list. */
export async function dbRenameConversation(id: string, title: string): Promise<{ ok: boolean }> {
  try {
    const s = await session();
    if (!s || !id) return { ok: false };
    const clean = title.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!clean) return { ok: false };
    const { error } = await s.supabase.from("assistant_conversations").update({ title: clean }).eq("id", id);
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}
