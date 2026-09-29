-- SPT-298 — server-side enforcement of the per-period quote cap.
--
-- Background: `electricians.quotes_used_this_period` is incremented
-- client-side by lib/subscription.ts -> incrementQuoteCount(). A
-- tampered or instrumented client could bypass that path by either
--   (a) skipping the increment entirely (no defense possible here —
--       handled by separate audit of job-creation rate), or
--   (b) writing quotes_used_this_period = 0 mid-period to reset the
--       counter and keep quoting indefinitely.
--
-- This trigger blocks (b): no row may end up with
-- quotes_used_this_period above the cap defined for its
-- subscription_tier, except when the counter is staying the same or
-- decreasing (the legitimate reset / downgrade / no-op paths).
--
-- Caps are intentionally inlined here rather than pulled from a
-- config table — this trigger IS the security boundary, so the
-- numbers below are the source of truth. lib/subscription.ts holds
-- the same values for UI display; if they ever drift, the trigger
-- wins.
--
-- Tier -> cap (SPT-201 pricing pivot, 2026-05-06):
--   'free'    -> 50   (Core,    £15.99/mo)
--   'starter' -> 200  (Connect, £39.99/mo)
--   'pro'     -> NULL (Grow,    £69.99/mo — unlimited)

CREATE OR REPLACE FUNCTION enforce_quote_cap()
RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  tier_limit int;
BEGIN
  -- Allow any UPDATE that doesn't increase the counter. Covers:
  --   * billing-period rollover (counter -> 0)
  --   * downgrade with stale counter
  --   * tier change with no counter movement
  --   * unrelated UPDATEs that happen to touch the row
  IF TG_OP = 'UPDATE'
     AND NEW.quotes_used_this_period <= COALESCE(OLD.quotes_used_this_period, 0) THEN
    RETURN NEW;
  END IF;

  tier_limit := CASE NEW.subscription_tier
    WHEN 'free'    THEN 50
    WHEN 'starter' THEN 200
    WHEN 'pro'     THEN NULL  -- unlimited
    ELSE 50                    -- defensive: treat unknown tier as the lowest cap
  END;

  -- Unlimited tier or under-cap write -> allow.
  IF tier_limit IS NULL OR NEW.quotes_used_this_period <= tier_limit THEN
    RETURN NEW;
  END IF;

  -- Over cap -> reject. ERRCODE check_violation surfaces cleanly via
  -- PostgREST as a 400-class error the client can branch on.
  RAISE EXCEPTION
    'quote_cap_exceeded: tier=% caps at % quotes per period (attempted %)',
    NEW.subscription_tier, tier_limit, NEW.quotes_used_this_period
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS electricians_quote_cap ON electricians;

CREATE TRIGGER electricians_quote_cap
BEFORE INSERT OR UPDATE OF quotes_used_this_period, subscription_tier
ON electricians
FOR EACH ROW
EXECUTE FUNCTION enforce_quote_cap();
