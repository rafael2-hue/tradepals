/**
 * Shared status + priority vocabularies (WEB-176). The semantic meaning lives here
 * (no JSX) so the `*-types.ts` metadata can tag each status with a `kind`; the
 * StatusBadge component maps a kind → its coloured icon. Blue is never a status
 * colour (money-only) — done/paid are green/onyx.
 */
export type StatusKind = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "cancelled" | "failed";

export type PriorityLevel = "none" | "low" | "medium" | "high" | "urgent";
