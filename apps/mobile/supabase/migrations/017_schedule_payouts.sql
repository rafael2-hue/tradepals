-- SPT-79 — run the issue-payouts edge function every day at 09:00 UTC.
-- Uses pg_cron + pg_net so Postgres itself calls our edge function.
-- Secret header matches PAYOUTS_CRON_SECRET on the edge function side.
--
-- NOTE ON SECRET HANDLING
-- -----------------------
-- After running this migration, run once as a Supabase admin (psql or
-- Dashboard SQL editor) to store the cron secret at the database level,
-- then re-run `select cron.schedule(...)` below — the migration can't
-- inject a secret safely via version control on its own.
--
--   alter database postgres set app.payouts_cron_secret = '<secret>';
--   -- then re-run the `select cron.schedule(...)` block below.
--
-- Without that setting the schedule will still fire but the header will
-- be empty, and the edge function will 401 every call (safe default).

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  perform cron.unschedule('tradepals-daily-payouts');
exception when others then null;
end $$;

select cron.schedule(
  'tradepals-daily-payouts',
  '0 9 * * *',
  $$
  select net.http_post(
    url := 'https://rlvypiebdocvcqitdcmf.supabase.co/functions/v1/issue-payouts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', coalesce(current_setting('app.payouts_cron_secret', true), '')
    ),
    body := '{}'::jsonb
  ) as request_id;
  $$
);
