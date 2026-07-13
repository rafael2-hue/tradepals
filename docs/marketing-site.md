# Marketing site — where it lives (WEB-313 decision)

**Decision: the marketing site is a route group inside this repo (`~/sitepilot`), not a separate app or repo.** Decided 2026-07-02 while building WEB-313/314/315.

## Why (the facts that decide it)

1. **One app already serves both surfaces.** The apex `tradepals.co` and `app.tradepals.co` are a single Next.js app on a single Vercel project. `src/proxy.ts` splits them by host: `app.*` → control center (Supabase auth), apex → marketing + the Coming Soon gate.
2. **The apex is bound to functional routes served by THIS app.** `/.well-known` (Apple AASA — universal links are baked into the shipped iOS build), `/pay` + `/p` (payment links already minted in the wild), `/invite` (invite-claim deep links), `/auth` (OAuth callbacks), `/api`, `/support` (App Store reviewer URL). Pointing the apex at a separate marketing app would break all of these, or require a rewrite/proxy layer whose only payoff today is theoretical deploy cadence.
3. **Shared design tokens fall out for free.** The marketing site must not build a parallel design system (WEB-315). Living in this repo, it imports the same `globals.css` semantic tokens (`paper` / `canvas` / `ink` / `muted` / `faint` / `line`, radii, shadows, dark theme) — one source of truth, zero duplication.
4. **The cadence argument is mitigated, not ignored.** The reason to separate was "app deploys shouldn't gate the site." Today nothing deploys to prod without the founder (saved-not-deployed directive), so the concern is theoretical. The isolation rules below keep the extraction path open if it ever becomes real.

## Isolation rules (so it stays extractable)

- **Routes:** marketing pages live in the `src/app/(marketing)/` route group (route groups don't affect URLs — the homepage stays `/`). Legal pages (`/privacy`, `/terms`) and functional routes stay where they are.
- **Components:** everything marketing-only lives under `src/components/marketing/` (illustrations under `src/components/marketing/illustrations/` — see `docs/illustration-system.md`).
- **Ownership:** the marketing-website agent owns `(marketing)` + `components/marketing` and touches nothing in `/dashboard`; app agents don't touch the marketing surface.
- **Extraction path (if a separate cadence is ever needed):** lift the route group + `components/marketing` into their own app; the functional routes stay with the app project and get `vercel.json` rewrites from the apex. Don't do this preemptively.

## Related docs

- `docs/illustration-system.md` — the onyx line-art illustration system (WEB-314).
- `src/proxy.ts` — host routing + the Coming Soon gate (`COMING_SOON` env, bypass cookie).
