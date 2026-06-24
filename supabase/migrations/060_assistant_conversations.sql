-- WEB-167 / SPT-394 — AI assistant conversation history (cross-surface).
--
-- Backs the web + phone assistant's persisted chats. Phase 1 (WEB-161) keeps these
-- in localStorage per user; this is the server source of truth so history syncs
-- across devices on the same account. Chats are PERSONAL to the signed-in user
-- (each staff member has their own assistant), so everything is scoped by
-- user_id = auth.uid() — NOT account-wide.
--
-- DEPLOY NOTES:
--   • Provisional number. The canonical migration sequence lives in the mobile
--     repo (…/sitepilot-mobile/supabase/migrations, currently through 059, with
--     052–058 owned by other in-flight branches). Fold this in with a final
--     non-colliding number at the next deploy batch.
--   • Additive + RLS-gated — touches nothing existing.
--   • NOT yet applied to prod (saved-but-not-deployed posture). Until it is, the
--     server actions return { ok:false } and the client stays on its local cache.

create extension if not exists pgcrypto;

-- ── Conversations ─────────────────────────────────────────────────────────
create table if not exists public.assistant_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null default 'New conversation',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_assistant_conversations_user
  on public.assistant_conversations(user_id, updated_at desc);

-- ── Messages ──────────────────────────────────────────────────────────────
-- user_id is denormalised onto messages so the RLS policy is a flat
-- `user_id = auth.uid()` (no join back to conversations) — short + reviewable,
-- matching the house style. The FK still enforces integrity + cascade delete.
create table if not exists public.assistant_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.assistant_conversations(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  text             text not null,
  created_at       timestamptz not null default now()
);

create index if not exists idx_assistant_messages_conversation
  on public.assistant_messages(conversation_id, created_at);

-- ── RLS — owner-only, no anon ─────────────────────────────────────────────
-- RLS on + a single owner policy each = deny by default for everyone else
-- (anon and other authenticated users). Never USING(true).
alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages       enable row level security;

create policy assistant_conversations_owner
  on public.assistant_conversations
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy assistant_messages_owner
  on public.assistant_messages
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
