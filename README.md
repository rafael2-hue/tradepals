# TradePals

TradePals — voice-first workflow tool for UK electricians. Unified monorepo for mobile app (React Native/Expo) and web platform (Next.js).

## Monorepo structure

- `apps/mobile` — React Native / Expo app (imported from `sitepilot-mobile` with full history)
- `apps/web` — Next.js app (imported from `sitepilot` with full history)

The repo uses [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces). There is a single `package-lock.json` at the root; the per-app lockfiles are gone.

## Getting started

```bash
npm install          # installs both apps, from the repo root
```

| Command | What it does |
|---|---|
| `npm run web` | Next.js dev server (`apps/web`) |
| `npm run build` / `npm run web:build` | Production build of the web app |
| `npm run web:lint` | Lint the web app |
| `npm run mobile` | Expo dev server (`apps/mobile`) |
| `npm run mobile:ios` / `npm run mobile:android` | Native builds of the mobile app |
| `npm test` / `npm run mobile:test` | Mobile Jest tests |

To run any other script in one app: `npm run <script> -w apps/web` (or `-w apps/mobile`).

## Adding dependencies

Always install from the repo root and target the app:

```bash
npm install some-package -w apps/web
npm install some-package -w apps/mobile
```

Don't run `npm install` inside an app folder — it would create a separate lockfile there.

### Why each app keeps its own `node_modules`

The two apps need different React versions (Expo SDK 54 / React Native 0.81 pins React 19.1.0; the web app tracks the latest React). To avoid the two apps sharing — and clashing on — React, each app's existing dependency tree was kept in its own `apps/<app>/node_modules`, with exactly the versions from its old lockfile.
