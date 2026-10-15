/**
 * Where to send someone after they sign in or up: the `next` the proxy puts on the
 * sign-in / sign-up link. Same-site paths only, so these pages can never be used to
 * bounce someone to another website.
 */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

/** The branch a QR code at a wholesaler's counter opens (/dashboard/branch/<code>), or null. */
export function branchCodeOf(next: string | null | undefined): string | null {
  return /^\/dashboard\/branch\/([a-z0-9-]{3,40})$/.exec(next ?? "")?.[1] ?? null;
}

/** `path` with `?next=…` added when there is somewhere to return to. */
export function withNext(path: string, next: string | null | undefined): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
