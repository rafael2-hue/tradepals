-- WEB-208: recurring jobs + projects — one shared mechanism.
--
-- Store an RFC-5545 RRULE string on the job/project (e.g.
-- "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=10"). A NULL means "does not repeat".
-- The DTSTART/anchor is the record's existing date (jobs.scheduled_at, or a
-- project's starts_on/due_on) — we do not duplicate it here.
--
-- Additive + idempotent. NOT APPLIED to prod: authored for the deploy batch to
-- apply (migration-number collisions are a known blocker — renumber if 080 is
-- taken in prod before applying). Occurrence GENERATION is intentionally not part
-- of this migration (see src/lib/rrule.ts expandOccurrences) — the column is the
-- durable model; expansion happens in app code over a visible window.

alter table if exists public.jobs
  add column if not exists recurrence_rule text;

alter table if exists public.projects
  add column if not exists recurrence_rule text;

comment on column public.jobs.recurrence_rule is
  'RFC-5545 RRULE for a repeating job (WEB-208); NULL = one-off. Anchor = scheduled_at.';
comment on column public.projects.recurrence_rule is
  'RFC-5545 RRULE for a repeating project (WEB-208); NULL = one-off. Anchor = starts_on/due_on.';
