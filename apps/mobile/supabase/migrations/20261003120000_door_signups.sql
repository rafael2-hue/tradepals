-- In-person ("door") sign-ups — founder plan, 3 October 2026.
--
--   1. The founder takes £25 on Square, then taps "New sign-up" on /dashboard/door.
--      That makes a ONE-TIME pass (signup_passes) shown as a QR code, so only
--      someone who has just paid can use it.
--   2. The electrician scans it, gives a name and email, enters the emailed code and
--      lands in Capture. redeem_signup_pass() marks the account as an in-person
--      founding member: Certify free for 3 months (billing_status 'founding'), then
--      the founding price, locked for life (lib/packages.ts).
--   3. The rest of the sign-up (company name, phone) is asked the first time they
--      open anything other than Capture (electricians.needs_details).
--
-- Who counts as a founder is the `founders` table, filled by hand in the SQL editor:
--   insert into founders (user_id) select id from auth.users where email = '<you>';
--
-- Everything here is additive. The web app reads these columns defensively, so it
-- runs (without door sign-ups) before this migration is applied.

-- 1 · Account columns -----------------------------------------------------------------

ALTER TABLE electricians
  ADD COLUMN IF NOT EXISTS signup_source  text,
  ADD COLUMN IF NOT EXISTS founding_until timestamptz,
  ADD COLUMN IF NOT EXISTS needs_details  boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN electricians.signup_source IS 'Where the account came from: in_person (a door sign-up pass), or NULL.';
COMMENT ON COLUMN electricians.founding_until IS 'End of the free founding period for an in-person sign-up. After it, the account needs a paid package.';
COMMENT ON COLUMN electricians.needs_details IS 'True until a door sign-up has given its company name and phone.';

-- 2 · Founders and passes ---------------------------------------------------------------

CREATE TABLE IF NOT EXISTS founders (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE
);
ALTER TABLE founders ENABLE ROW LEVEL SECURITY; -- no policies: read only through the functions below

CREATE TABLE IF NOT EXISTS signup_passes (
  token        text PRIMARY KEY,
  created_by   uuid NOT NULL REFERENCES auth.users (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '2 hours',
  amount_pence integer NOT NULL DEFAULT 2500,
  redeemed_by  uuid REFERENCES auth.users (id),
  redeemed_at  timestamptz
);
ALTER TABLE signup_passes ENABLE ROW LEVEL SECURITY; -- no policies: functions only

CREATE INDEX IF NOT EXISTS idx_signup_passes_created_by ON signup_passes (created_by, created_at DESC);

-- 3 · Functions ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION is_founder()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM founders WHERE user_id = auth.uid());
$$;

-- A new one-time pass. Founders only.
CREATE OR REPLACE FUNCTION create_signup_pass()
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM founders WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_founder' USING ERRCODE = 'insufficient_privilege';
  END IF;
  t := substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  INSERT INTO signup_passes (token, created_by) VALUES (t, auth.uid());
  RETURN t;
END;
$$;

-- What the sign-up page needs to know about a pass: ok | used | expired | unknown.
CREATE OR REPLACE FUNCTION check_signup_pass(p_token text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN p.token IS NULL THEN 'unknown'
    WHEN p.redeemed_by IS NOT NULL THEN 'used'
    WHEN p.expires_at < now() THEN 'expired'
    ELSE 'ok'
  END
  FROM (SELECT 1) one
  LEFT JOIN signup_passes p ON p.token = p_token;
$$;

-- The founder's phone polls this to see the sign-up land.
CREATE OR REPLACE FUNCTION signup_pass_status(p_token text)
RETURNS TABLE (redeemed boolean, name text, today integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM founders WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_founder' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
  SELECT p.redeemed_by IS NOT NULL,
         e.contact_name,
         (SELECT count(*)::int FROM signup_passes s
           WHERE s.created_by = auth.uid() AND s.redeemed_at >= date_trunc('day', now()))
  FROM signup_passes p
  LEFT JOIN electricians e ON e.id = p.redeemed_by
  WHERE p.token = p_token;
END;
$$;

-- Spend a pass on the signed-in account. Idempotent for the account that spent it.
CREATE OR REPLACE FUNCTION redeem_signup_pass(p_token text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN
    RETURN false;
  END IF;

  UPDATE signup_passes
     SET redeemed_by = me, redeemed_at = now()
   WHERE token = p_token AND redeemed_by IS NULL AND expires_at > now();

  IF NOT FOUND THEN
    RETURN EXISTS (SELECT 1 FROM signup_passes WHERE token = p_token AND redeemed_by = me);
  END IF;

  -- Certify, free until founding_until. An account already paying keeps its package.
  UPDATE electricians
     SET signup_source      = 'in_person',
         founding_until     = now() + interval '3 months',
         needs_details      = true,
         subscription_tier  = CASE WHEN billing_status IS NOT NULL AND billing_status <> 'founding'
                                    THEN subscription_tier ELSE 'starter' END,
         billing_status     = CASE WHEN billing_status IS NOT NULL AND billing_status <> 'founding'
                                    THEN billing_status ELSE 'founding' END,
         billing_updated_at = now()
   WHERE id = me;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION is_founder(), create_signup_pass(), signup_pass_status(text), redeem_signup_pass(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_founder(), create_signup_pass(), signup_pass_status(text), redeem_signup_pass(text) TO authenticated;
REVOKE ALL ON FUNCTION check_signup_pass(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION check_signup_pass(text) TO anon, authenticated;

-- 4 · The founding period ends ------------------------------------------------------------
-- After founding_until a founding account reads as having no package (the web app
-- applies the same rule to the owner's own row in lib/auth.ts).

CREATE OR REPLACE FUNCTION account_subscription_tier()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN owner.billing_status = 'founding' AND owner.founding_until < now() THEN 'free'
    ELSE COALESCE(owner.subscription_tier, 'free')
  END
  FROM electricians me
  LEFT JOIN electricians owner ON owner.id = COALESCE(me.account_owner_id, me.id)
  WHERE me.id = auth.uid();
$$;
