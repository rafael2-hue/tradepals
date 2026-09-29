-- SPT-275 — server-side rate limiting for edge functions.
--
-- Three endpoints carry real abuse risk:
--   send-invoice            -> spam customers with emails / SMS
--   validate-receipt        -> Apple receipt replay attempts
--   create-payment-intent   -> DoS the Stripe API key + rack up Stripe costs
--
-- A Postgres-backed sliding window keeps the implementation simple +
-- uses existing infra (no Upstash / Redis dependency).
--
-- Approach: every guarded call writes a row to rate_limit_events keyed
-- by `bucket_key` (typically `ip:<ip>` from the request's
-- x-forwarded-for / cf-connecting-ip header) and the endpoint name.
-- The RPC `check_and_consume_rate_limit` counts events in the window
-- and inserts a new one atomically; returns false if the cap is hit.

CREATE TABLE IF NOT EXISTS rate_limit_events (
  id        bigserial PRIMARY KEY,
  bucket_key text NOT NULL,
  endpoint  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Hot lookup index: every check counts rows for one (bucket_key, endpoint)
-- in a small time window. Composite on (bucket_key, endpoint, created_at)
-- supports both the count + the window filter efficiently.
CREATE INDEX IF NOT EXISTS rate_limit_events_lookup
  ON rate_limit_events (bucket_key, endpoint, created_at DESC);

-- check_and_consume_rate_limit
-- Returns true when the caller is under the limit + records this hit.
-- Returns false when at-or-over the limit (caller should respond 429).
--
-- SECURITY DEFINER so edge functions can call it without RLS on the
-- table (and we don't expose rate_limit_events to client roles).
CREATE OR REPLACE FUNCTION check_and_consume_rate_limit(
  p_bucket_key text,
  p_endpoint text,
  p_window_seconds int,
  p_max_requests int
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  current_count int;
BEGIN
  SELECT count(*) INTO current_count
  FROM rate_limit_events
  WHERE bucket_key = p_bucket_key
    AND endpoint = p_endpoint
    AND created_at > NOW() - (p_window_seconds || ' seconds')::interval;

  IF current_count >= p_max_requests THEN
    RETURN false;
  END IF;

  INSERT INTO rate_limit_events (bucket_key, endpoint)
  VALUES (p_bucket_key, p_endpoint);

  RETURN true;
END;
$$;

-- Optional housekeeping. Call manually from a cron job or admin tool
-- to keep the table from growing unbounded. Window math only cares
-- about events younger than ~1 minute; 24h is conservative breathing
-- room.
CREATE OR REPLACE FUNCTION cleanup_rate_limit_events(p_older_than_hours int DEFAULT 24)
RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  deleted bigint;
BEGIN
  DELETE FROM rate_limit_events
  WHERE created_at < NOW() - (p_older_than_hours || ' hours')::interval;
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;

-- Lock the table away from anon / authenticated roles. Edge functions
-- call the RPC via SECURITY DEFINER so they don't need direct table
-- access.
ALTER TABLE rate_limit_events ENABLE ROW LEVEL SECURITY;
-- No policies created => no one but service_role + SECURITY DEFINER
-- functions can read / write.
