/**
 * Client-safe signal (WEB-451) — opens the non-modal SPARK assistant dock from
 * anywhere, optionally seeding it with an initial prompt to auto-send. The Home
 * launcher's command bar dispatches this; <AssistantDock> listens, opens the
 * panel (no backdrop — the app stays interactive, per design rule #10 / WEB-165)
 * and, when a prompt rides along, starts a fresh thread and asks it once.
 *
 * Kept in its own module (no server-only imports) so both the Home launcher
 * (client) and the dock (client) can import it — mirrors inbox-events.ts.
 */
export const OPEN_ASSISTANT_EVENT = "assistant:open";

export type OpenAssistantDetail = { prompt?: string };

/** Open the assistant dock; pass a prompt to start a new thread and send it. */
export function openAssistant(prompt?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<OpenAssistantDetail>(OPEN_ASSISTANT_EVENT, { detail: { prompt } }),
  );
}
