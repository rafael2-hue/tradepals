# TradePals

TradePals — voice-first workflow tool for UK electricians. Unified monorepo for mobile app (React Native/Expo) and web platform (Next.js).

## Monorepo structure

- `apps/mobile` — React Native / Expo app from `sitepilot-mobile`
- `apps/web` — Next.js app from `sitepilot`
- `packages/shared` — shared utilities and types

## Import plan

This repository will merge both source repos while preserving their git histories using `git subtree`.

- `sitepilot-mobile` -> `apps/mobile`
- `sitepilot` -> `apps/web`

## Maintainer notes

The branch is prepared for the repo merge and will be updated once the source histories are imported.
