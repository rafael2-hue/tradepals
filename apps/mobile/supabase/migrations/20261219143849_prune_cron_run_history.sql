-- pg_cron logs every run in cron.job_run_details and never clears it. With the
-- webhook dispatcher running every minute it grew to 258 MB / 425k rows by
-- Dec 2026, and scanning it drained the disk IO budget and took the database
-- down (19 Dec 2026). Keep only the last 7 days, pruned once a day.
--
-- Already applied to the linked project (version 20261219143849); the one-off
-- cleanup of the existing backlog was run by hand and is not part of this file.
select cron.schedule(
  'tradepals-prune-cron-history',
  '23 3 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$
);
