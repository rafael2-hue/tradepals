/**
 * Inbox thread windowing (WEB-331) — plain constants shared by the server loader
 * (`inbox.ts`) and the client view (`InboxView`). Kept in its own module with no
 * server-only imports so the client bundle can use them without pulling in
 * `next/headers` via the Supabase server client.
 *
 * The Inbox list is grouped one-thread-per-job and paged by job so older notes +
 * captured customer emails ("previous days") stay reachable via "Load older
 * conversations": load INBOX_JOB_PAGE jobs per page, growing a page at a time up
 * to INBOX_MAX_JOBS.
 */
export const INBOX_JOB_PAGE = 80;
export const INBOX_MAX_JOBS = 800;
