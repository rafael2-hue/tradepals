/**
 * Inbox pagination constants (WEB-414) — shared by the server loader (`inbox.ts`)
 * and the client view (`InboxView`). Kept in its own module with no server-only
 * imports so the client bundle can use them without pulling in `next/headers` via
 * the Supabase server client.
 *
 * The Inbox groups messages + notes one-thread-per-job and pages by a DATE CURSOR
 * on ACTIVITY (not job-creation): each "Load older" step reveals INBOX_PAGE more
 * threads walking backwards in time (`?before=<epoch-ms>`), so every captured email
 * + note stays reachable and same-day activity on an older job still surfaces.
 *
 * Nothing is ever fetched all at once:
 *  • INBOX_ACTIVITY_SCAN — the most-recent rows scanned per stream (two columns
 *    only) to rank threads by activity;
 *  • INBOX_JOBS_SCAN — the most-recent jobs scanned for legacy quote-JSONB notes +
 *    customer names + server-side search;
 *  • INBOX_ENTRY_CAP — the most-recent message/note rows loaded for the visible page;
 *  • INBOX_MAX_THREADS — the ceiling on rendered depth (beyond it, use search).
 */
export const INBOX_PAGE = 50;
export const INBOX_MAX_THREADS = 400;
export const INBOX_ACTIVITY_SCAN = 6000;
export const INBOX_JOBS_SCAN = 2000;
export const INBOX_ENTRY_CAP = 6000;
