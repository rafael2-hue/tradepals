-- TradePals packages (Certify £29 / Business £59) paid through Stripe Billing.
--
-- The web app's package config is apps/web/src/lib/packages.ts; setup steps are in
-- apps/web/docs/billing-setup.md. DB tier literals are unchanged:
--   'starter' -> Certify   (30 certificates a month, one user)
--   'pro'     -> Business  (unlimited, whole team)
--   'free'    -> no package yet
--
-- What this migration does:
--   1. Billing columns on electricians, written only by the billing-webhook edge
--      function (service role) or by hand in the SQL editor.
--   2. Closes the self-upgrade hole: the "Users can update own profile" policy let a
--      signed-in user write their own subscription_tier. A trigger now rejects any
--      change to the tier or billing columns made with a user's session, and forces
--      'free' on profile rows a user creates. Service-role writes (billing-webhook,
--      validate-receipt), SECURITY DEFINER functions and the SQL editor pass through.
--   3. account_subscription_tier(): the package belongs to the account, and staff
--      can't read the owner's row under RLS, so this returns the account root's tier.
--   4. Certify's monthly certificate cap, enforced on insert for every surface
--      (web and phone). Only accounts on the new billing (billing_status set) are
--      capped, so rows left over from the old in-app plans are untouched.
--
-- Requires the team columns (electricians.account_owner_id) from the account /
-- staff migrations.

-- 1 · Billing columns ------------------------------------------------------------

ALTER TABLE electricians
  ADD COLUMN IF NOT EXISTS billing_customer_id     text,
  ADD COLUMN IF NOT EXISTS billing_subscription_id text,
  ADD COLUMN IF NOT EXISTS billing_status          text,
  ADD COLUMN IF NOT EXISTS billing_updated_at      timestamptz;

COMMENT ON COLUMN electricians.billing_customer_id IS 'Stripe customer (cus_...) paying for the TradePals package. Set by billing-webhook.';
COMMENT ON COLUMN electricians.billing_subscription_id IS 'Stripe subscription (sub_...) for the TradePals package. Set by billing-webhook.';
COMMENT ON COLUMN electricians.billing_status IS 'Stripe subscription status (active, past_due, canceled, ...), or "manual" for a package set by hand. NULL = not on the packages billing.';

CREATE INDEX IF NOT EXISTS idx_electricians_billing_subscription
  ON electricians (billing_subscription_id) WHERE billing_subscription_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_electricians_billing_customer
  ON electricians (billing_customer_id) WHERE billing_customer_id IS NOT NULL;

-- 2 · Only billing can change the package ------------------------------------------

CREATE OR REPLACE FUNCTION guard_electrician_billing()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Requests made with a user's session run as authenticated (or anon). Everything
  -- else — service role, SECURITY DEFINER functions, the SQL editor — is trusted.
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.subscription_tier       := 'free';
    NEW.billing_customer_id     := NULL;
    NEW.billing_subscription_id := NULL;
    NEW.billing_status          := NULL;
    NEW.billing_updated_at      := NULL;
    RETURN NEW;
  END IF;

  IF NEW.subscription_tier       IS DISTINCT FROM OLD.subscription_tier
  OR NEW.billing_customer_id     IS DISTINCT FROM OLD.billing_customer_id
  OR NEW.billing_subscription_id IS DISTINCT FROM OLD.billing_subscription_id
  OR NEW.billing_status          IS DISTINCT FROM OLD.billing_status
  OR NEW.billing_updated_at      IS DISTINCT FROM OLD.billing_updated_at THEN
    RAISE EXCEPTION 'billing_fields_locked: the package can only be changed through billing'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;

-- Named to sort before electricians_quote_cap, so the tier is settled before the
-- quote cap reads it.
DROP TRIGGER IF EXISTS electricians_billing_guard ON electricians;

CREATE TRIGGER electricians_billing_guard
BEFORE INSERT OR UPDATE ON electricians
FOR EACH ROW
EXECUTE FUNCTION guard_electrician_billing();

-- 3 · The account's package, readable by every member ------------------------------

CREATE OR REPLACE FUNCTION account_subscription_tier()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(owner.subscription_tier, 'free')
  FROM electricians me
  LEFT JOIN electricians owner ON owner.id = COALESCE(me.account_owner_id, me.id)
  WHERE me.id = auth.uid();
$$;

REVOKE ALL ON FUNCTION account_subscription_tier() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION account_subscription_tier() TO authenticated;

-- 4 · Certify's monthly certificate cap ----------------------------------------------
--
-- Inlined on purpose, like enforce_quote_cap (035): this trigger is the boundary.
-- lib/packages.ts holds the same number for display; if they drift, the trigger wins.
-- The month is the calendar month in UTC, matching monthStartIso() in the web app.

CREATE OR REPLACE FUNCTION enforce_certificate_allowance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  root        uuid;
  root_tier   text;
  root_status text;
  cap         int;
  used        int;
BEGIN
  SELECT COALESCE(account_owner_id, id) INTO root
  FROM electricians WHERE id = NEW.electrician_id;
  IF root IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT subscription_tier, billing_status INTO root_tier, root_status
  FROM electricians WHERE id = root;

  cap := CASE
    WHEN root_tier = 'starter' AND root_status IS NOT NULL THEN 30  -- Certify
    ELSE NULL                                                       -- Business, or not on packages
  END;
  IF cap IS NULL THEN
    RETURN NEW;
  END IF;

  -- One insert at a time per account, so two saves can't both see 29.
  PERFORM pg_advisory_xact_lock(hashtext('certificate_allowance:' || root::text));

  SELECT count(*) INTO used
  FROM eicr_certificates c
  JOIN electricians e ON e.id = c.electrician_id
  WHERE COALESCE(e.account_owner_id, e.id) = root
    AND c.created_at >= (date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');

  IF used >= cap THEN
    RAISE EXCEPTION 'certificate_allowance_reached: Certify includes % certificates a month', cap
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS eicr_certificates_allowance ON eicr_certificates;

CREATE TRIGGER eicr_certificates_allowance
BEFORE INSERT ON eicr_certificates
FOR EACH ROW
EXECUTE FUNCTION enforce_certificate_allowance();
