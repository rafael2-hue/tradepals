# WEB-323 — 2.9% invoice → pay → payout flow: prod verification (code side)

Date: 2026-07-03 · Prod project `rlvypiebdocvcqitdcmf` · Method: traced both
repos end-to-end, then `supabase functions download` of every payment function
and diffed the **actually-deployed** sources against the repo.

## Verdict

The code path on prod is coherent end-to-end. Money model is Stripe
**separate charges + transfers**: 100% of a customer payment lands on the
platform account; the webhook computes commission at
`PLATFORM_COMMISSION_RATE = 0.029` (verified in the **deployed** v41
stripe-webhook, not just the repo) and writes `electrician_payout_pence =
amount − commission − referrer split`; transfers to the electrician's
connected account go out via the hourly `issue-payouts` cron and the
on-demand `request-payout` (£10 floor). No hold window — `payout_eligible_at
= paid_at`.

## Verified on prod

| check | result |
|---|---|
| all payment fns deployed | send-invoice v40 · stripe-webhook v41 · mint-payment-link v15 · pay-redirect v9 · issue-payouts v22 · request-payout v15 · create-payment-intent v35 · create-connect-account v24 |
| commission constant in deployed webhook | `0.029` ✓ (single authoritative site at settlement) |
| web send rail emails the customer | ✓ deployed send-invoice v40 sends via Resend when `send_email:true`, returns `emailSent` (the repo copy was stale — see below) |
| webhook signature verification | ✓ deployed v41 verifies; secret present (`STRIPE_WEBHOOK_SECRET`, legacy name — code tries `_LIVE`/`_TEST`/legacy in order, so this works) |
| paid-amount tamper check | ✓ deployed v41 has WEB-275 cross-check of Stripe-paid amount vs `invoice_amount` |
| customer receipt email | ✓ deployed v41 (WEB-286) |
| refund → transfer reversal | ✓ deployed v41 reverses payouts on `charge.refunded`, `requires_manual_recovery` on failure |
| payout rails identical repo↔prod | ✓ `issue-payouts` + `pay-redirect` byte-identical |
| secrets present (names) | `STRIPE_SECRET_KEY` · `STRIPE_WEBHOOK_SECRET` · `PAYOUTS_CRON_SECRET` · `PAY_REDIRECT_BASE_URL` · `RESEND_API_KEY` ✓ |
| hourly payout cron scheduled | ✓ migration `032_payouts_hourly` (`cron.schedule` → `issue-payouts`), applied on prod |

## Fixed as part of this ticket

The deployed sources of **send-invoice, stripe-webhook, mint-payment-link,
request-payout** existed in *no git branch* (hot-edited + deployed, same
pattern as the WEB-316 migrations). Deploying functions from the repo would
have **regressed prod** — dropping invoice emails, receipts and the WEB-275
amount check. The deployed sources are now committed verbatim on
`rafaeljvj22/web-316-commit-missing-prod-migrations` (mobile repo), so
repo == prod for every payment function.

## Cannot be verified from code (needs dashboard eyes — user)

1. **Live vs test mode** — `STRIPE_SECRET_KEY` value is hidden; whether prod
   runs `sk_live_` is only visible in the Stripe/Supabase dashboards.
2. **Webhook endpoint registration** — that Stripe actually points a live
   webhook at `…/functions/v1/stripe-webhook` with the same signing secret.
3. **Cron secret pairing** — DB GUC `app.payouts_cron_secret` must equal the
   `PAYOUTS_CRON_SECRET` edge secret; if they drift, every hourly sweep 401s
   **silently** and automatic payouts stop (on-demand cashout still works).
   Worth a one-off manual `issue-payouts` invoke to confirm a 200.

## Flags (not blocking, worth tickets)

- **CORS `'*'` on prod** for mint-payment-link + request-payout (repo had
  pinned `tradepals.co`; someone loosened it live). Harmless for current
  server-side callers; tighten to an allow-list
  (`tradepals.co` + `app.tradepals.co`) at next function deploy.
- **2.9% constant triplicated** — deployed webhook (authoritative), dead
  `capture-payment`, and web display `src/lib/invoices.ts:17`. Drift risk.
- **`capture-payment` is dead + divergent** (no callers, wrong status flow,
  no payout fields) — delete it rather than leave a trap.
- **Platform float** — refund-after-payout leaves the platform out of pocket
  until the reversal recovers it; `requires_manual_recovery` rows need a
  surfacing/alerting story eventually.
