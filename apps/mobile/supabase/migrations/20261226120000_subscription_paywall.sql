-- TradePals subscription + paywall (founder, 26 December 2026): one plan, £19 a month
-- + VAT, 14-day trial with a card up front, paid through Stripe Billing.
--
-- Applying this changes nothing for anyone: the paywall ships switched OFF
-- (billing_settings.paywall_on). Setup, test and switch-on: apps/web/docs/billing-setup.md.
--
--   1. billing_settings      one row of switches: price, trial, VAT, grace, on/off.
--   2. account_subscriptions one row per account (the OWNER's id; staff share it),
--                            written only by the edge functions (service role).
--   3. account_has_access()  the one rule for who gets in; my_subscription() is what
--                            the web app reads.
--   4. apply_stripe_subscription() the one way a Stripe subscription is recorded.
--   5. A certificate check in the database, off by default (see section 5).
--
-- Replaces the packages billing of 20260930120000, which was never applied to
-- production. Needs account_root() (account roles migration). Safe to run twice.

-- 1 · Settings ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.billing_settings (
  id                      boolean PRIMARY KEY DEFAULT true CHECK (id),
  paywall_on              boolean NOT NULL DEFAULT false,
  stripe_price_id         text,
  trial_days              integer NOT NULL DEFAULT 14 CHECK (trial_days BETWEEN 0 AND 730),
  trial_needs_card        boolean NOT NULL DEFAULT true,
  charge_vat              boolean NOT NULL DEFAULT true,
  grace_days              integer NOT NULL DEFAULT 7 CHECK (grace_days BETWEEN 0 AND 60),
  block_certificates_in_db boolean NOT NULL DEFAULT false
);
INSERT INTO public.billing_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY; -- no policies: service role + functions only

COMMENT ON COLUMN public.billing_settings.paywall_on IS 'The master switch. Off = everyone has full access.';
COMMENT ON COLUMN public.billing_settings.charge_vat IS 'Adds VAT at checkout through Stripe Tax. Turn off if TradePals is not VAT registered.';
COMMENT ON COLUMN public.billing_settings.grace_days IS 'Days an account keeps working after a failed payment.';
COMMENT ON COLUMN public.billing_settings.block_certificates_in_db IS 'Also refuse new and completed certificates in the database, which reaches the phone app.';

-- 2 · One subscription per account -------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.account_subscriptions (
  account_id             uuid PRIMARY KEY REFERENCES public.electricians (id) ON DELETE CASCADE,
  stripe_customer_id     text,
  stripe_subscription_id text UNIQUE,
  status                 text,
  trial_ends_at          timestamptz,
  period_ends_at         timestamptz,
  cancels_at_period_end  boolean NOT NULL DEFAULT false,
  past_due_since         timestamptz,
  trial_used             boolean NOT NULL DEFAULT false,
  free_until             timestamptz,
  stripe_read_at         timestamptz,
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_account_subscriptions_customer ON public.account_subscriptions (stripe_customer_id);
ALTER TABLE public.account_subscriptions ENABLE ROW LEVEL SECURITY; -- no policies: read through my_subscription()

COMMENT ON COLUMN public.account_subscriptions.free_until IS 'Free access set by hand until this time (infinity = for good). Wins over the subscription.';
COMMENT ON COLUMN public.account_subscriptions.stripe_read_at IS 'When this state was read from Stripe, so an older read never overwrites a newer one.';

-- Supabase grants new tables to anon/authenticated by default; RLS already refuses
-- them, and this makes it explicit.
REVOKE ALL ON public.billing_settings, public.account_subscriptions FROM anon, authenticated;

-- 3 · Who gets in ------------------------------------------------------------------------
-- active / trialing: yes. past_due: yes for grace_days, with a banner. Anything else
-- (canceled, unpaid, incomplete, paused, never subscribed): no.

CREATE OR REPLACE FUNCTION public.account_has_access(p_account uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE
    WHEN NOT s.paywall_on THEN true
    WHEN a.free_until > now() THEN true
    WHEN a.status IN ('active', 'trialing') THEN true
    WHEN a.status = 'past_due' THEN
      now() < COALESCE(a.past_due_since, a.updated_at) + make_interval(days => s.grace_days)
    ELSE false
  END
  FROM public.billing_settings s
  LEFT JOIN public.account_subscriptions a ON a.account_id = p_account
  WHERE s.id;
$$;
REVOKE ALL ON FUNCTION public.account_has_access(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.account_has_access(uuid) TO service_role;

-- The signed-in person's view of their account's subscription. No Stripe ids.
CREATE OR REPLACE FUNCTION public.my_subscription()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'paywall_on',    s.paywall_on,
    -- Someone with no profile yet is still signing up; onboarding deals with them.
    'has_access',    me.root IS NULL OR public.account_has_access(me.root),
    'status',        a.status,
    'free',          COALESCE(a.free_until > now(), false),
    'trial_ends_at', a.trial_ends_at,
    'period_ends_at', a.period_ends_at,
    'cancels_at_period_end', COALESCE(a.cancels_at_period_end, false),
    'grace_ends_at', CASE WHEN a.status = 'past_due'
                       THEN COALESCE(a.past_due_since, a.updated_at) + make_interval(days => s.grace_days) END,
    'has_billing',   a.stripe_customer_id IS NOT NULL AND a.stripe_subscription_id IS NOT NULL
  )
  FROM public.billing_settings s
  CROSS JOIN (SELECT public.account_root(auth.uid()) AS root) me
  LEFT JOIN public.account_subscriptions a ON a.account_id = me.root
  WHERE s.id;
$$;
REVOKE ALL ON FUNCTION public.my_subscription() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_subscription() TO authenticated;

-- 4 · Recording a Stripe subscription ----------------------------------------------------
-- The edge functions re-read the subscription from Stripe and pass its current state.
-- Returns 'applied', 'stale' (a newer read is already saved), 'ignored' (an old
-- subscription ending while a newer one is live) or 'no_account'.

CREATE OR REPLACE FUNCTION public.apply_stripe_subscription(
  p_account        uuid,
  p_customer       text,
  p_subscription   text,
  p_status         text,
  p_trial_end      timestamptz,
  p_period_end     timestamptz,
  p_cancels        boolean,
  p_read_at        timestamptz
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  cur public.account_subscriptions;
  live constant text[] := ARRAY['active', 'trialing', 'past_due'];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.electricians WHERE id = p_account) THEN
    RETURN 'no_account';
  END IF;
  INSERT INTO public.account_subscriptions (account_id) VALUES (p_account) ON CONFLICT DO NOTHING;
  SELECT * INTO cur FROM public.account_subscriptions WHERE account_id = p_account FOR UPDATE;

  IF cur.stripe_subscription_id = p_subscription AND cur.stripe_read_at > p_read_at THEN
    RETURN 'stale';
  END IF;
  IF cur.stripe_subscription_id IS DISTINCT FROM p_subscription
     AND cur.status = ANY (live) AND NOT (p_status = ANY (live)) THEN
    RETURN 'ignored';
  END IF;

  UPDATE public.account_subscriptions SET
    stripe_customer_id     = p_customer,
    stripe_subscription_id = p_subscription,
    status                 = p_status,
    trial_ends_at          = p_trial_end,
    period_ends_at         = p_period_end,
    cancels_at_period_end  = COALESCE(p_cancels, false),
    -- The grace period runs from the first failure, not from each retry.
    past_due_since         = CASE
      WHEN p_status <> 'past_due' THEN NULL
      WHEN cur.status = 'past_due' AND cur.stripe_subscription_id = p_subscription
        THEN COALESCE(cur.past_due_since, now())
      ELSE now() END,
    trial_used             = cur.trial_used OR p_trial_end IS NOT NULL,
    stripe_read_at         = p_read_at,
    updated_at             = now()
  WHERE account_id = p_account;
  RETURN 'applied';
END;
$$;
REVOKE ALL ON FUNCTION public.apply_stripe_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_stripe_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  TO service_role;

-- 5 · Certificates, in the database ------------------------------------------------------
-- The web app is gated in proxy.ts. This reaches the phone app too, so it has its own
-- switch, off by default: Apple lets a sole trader's app rely on a subscription bought
-- on the website only if it is also sold in the app (guideline 3.1.3(b)).

CREATE OR REPLACE FUNCTION public.require_subscription_for_certificate()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT (SELECT block_certificates_in_db FROM public.billing_settings WHERE id) THEN
    RETURN NEW;
  END IF;
  -- Editing or filing an existing certificate stays possible; making or completing one doesn't.
  IF TG_OP = 'UPDATE' AND NOT (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed') THEN
    RETURN NEW;
  END IF;
  IF NOT public.account_has_access(public.account_root(NEW.electrician_id)) THEN
    RAISE EXCEPTION 'subscription_required: this TradePals account is not active'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS eicr_certificates_subscription ON public.eicr_certificates;
CREATE TRIGGER eicr_certificates_subscription
BEFORE INSERT OR UPDATE OF status ON public.eicr_certificates
FOR EACH ROW EXECUTE FUNCTION public.require_subscription_for_certificate();
