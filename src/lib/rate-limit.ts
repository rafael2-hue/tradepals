// WEB-341 — lightweight in-process, per-key throttle for the public,
// unauthenticated quote endpoints (Path B self-quote). This is a best-effort
// cost/DoS guard: on serverless each instance keeps its own counters and they
// reset on cold start, so it caps a single scripted loop hitting one instance
// rather than acting as a distributed rate limiter. It intentionally adds no
// DB/Auth dependency and never loosens any existing check.

type Bucket = { count: number; resetAt: number };

// Module-scoped so it survives across requests within the same instance.
const buckets = new Map<string, Bucket>();

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
};

/**
 * Fixed-window counter. Returns ok=false once `limit` is exceeded within
 * `windowMs`. Callers should translate ok=false into a 429 with Retry-After.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  // Opportunistically prune expired buckets so memory can't grow unbounded
  // from a spray of distinct IPs. Cheap: only runs when the map is sizeable.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (now >= b.resetAt) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  if (existing.count > limit) {
    return { ok: false, remaining: 0, retryAfterSec };
  }
  return { ok: true, remaining: Math.max(0, limit - existing.count), retryAfterSec };
}

/**
 * Best-effort client IP from proxy headers. On Vercel `x-forwarded-for` is set
 * by the platform and its left-most entry is the real client. Falls back to
 * `x-real-ip`, then a constant bucket so throttling still applies when no IP is
 * present (e.g. local dev) rather than silently disabling the guard.
 */
export function clientIpFrom(headers: Headers): string {
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}
