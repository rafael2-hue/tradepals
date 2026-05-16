-- SPT-252 — bump the issue-payouts cron from daily (09:00 UTC) to hourly.
-- The 3-day platform hold was removed in stripe-webhook (commit 9f4dbe2),
-- but the cron only swept once a day at 09:00 UTC, so worst-case payout
-- latency was still ~24h. Hourly sweeps cap that at ~60 minutes.
--
-- Drops the old 'tradepals-daily-payouts' entry and registers a new
-- 'tradepals-hourly-payouts' entry. The unschedule is wrapped in
-- exception-suppression so re-running the migration on a DB that's
-- already on the new schedule doesn't error.
--
-- Secret handling unchanged — same `app.payouts_cron_secret` GUC and
-- same `x-cron-secret` header. Edge function URL unchanged.

do $$
begin
  perform cron.unschedule('tradepals-daily-payouts');
exception when others then null;
end $$;

do $$
begin
  perform cron.unschedule('tradepals-hourly-payouts');
exception when others then null;
end $$;

select cron.schedule(
  'tradepals-hourly-payouts',
  '0 * * * *',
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
