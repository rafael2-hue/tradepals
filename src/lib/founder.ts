/**
 * Founder gate (WEB-282). A handful of internal-only dev tools (e.g. the email
 * QA harness) are visible only to the founder — never in the nav, and a 404 for
 * everyone else, so there's no prod behaviour change for real accounts.
 *
 * Allowlist comes from the `FOUNDER_EMAILS` env (comma-separated) so it can be
 * changed without a deploy; falls back to the known founder address.
 */

const DEFAULT_FOUNDERS = "rafael.jvj22@gmail.com";

export function founderEmails(): string[] {
  return (process.env.FOUNDER_EMAILS || DEFAULT_FOUNDERS)
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isFounder(email: string | null | undefined): boolean {
  if (!email) return false;
  return founderEmails().includes(email.toLowerCase());
}
