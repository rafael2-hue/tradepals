import { toast as sonner, type ExternalToast } from "sonner";

/**
 * The one notification surface for the whole web app (WEB-390 · CLAUDE.md #18). Thin
 * wrappers over `sonner` so callers never touch sonner directly and every toast gets
 * our per-type defaults. Durations are fixed per type so the CSS progress line (keyed
 * off `data-type` in globals.css) stays in lockstep with sonner's auto-dismiss +
 * built-in hover-pause. Types are neutral/onyx (success), restrained red (error) and
 * neutral (info) — never blue (blue is money-only, #2).
 */
const DURATION = { success: 5000, info: 5000, error: 8000 } as const;

export const toast = {
  success: (message: string, opts?: ExternalToast) => sonner.success(message, { duration: DURATION.success, ...opts }),
  error: (message: string, opts?: ExternalToast) => sonner.error(message, { duration: DURATION.error, ...opts }),
  info: (message: string, opts?: ExternalToast) => sonner.info(message, { duration: DURATION.info, ...opts }),
  /** Dismiss a toast (or all) — e.g. cancel a loading toast. */
  dismiss: (id?: string | number) => sonner.dismiss(id),
};

export type Toast = typeof toast;
