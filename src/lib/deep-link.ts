/**
 * Extract an electrician slug from a deep link URL.
 *
 * Supported URL formats:
 * - https://quotepilot.com/dave-sparks
 * - quotepilot://dave-sparks
 * - quotepilot://electrician/dave-sparks
 *
 * Returns the slug or null if the URL doesn't match.
 */
export function extractSlugFromUrl(url: string): string | null {
  try {
    // Handle custom scheme: quotepilot://dave-sparks or quotepilot://electrician/dave-sparks
    if (url.startsWith('quotepilot://')) {
      const path = url.replace('quotepilot://', '').replace(/^\/+/, '');
      const segments = path.split('/').filter(Boolean);
      if (segments.length === 1) return segments[0];
      if (segments.length === 2 && segments[0] === 'electrician') return segments[1];
      return null;
    }

    // Handle https URLs: https://quotepilot.com/dave-sparks
    const parsed = new URL(url);
    const pathSegments = parsed.pathname.split('/').filter(Boolean);

    // Skip known non-slug paths
    const reservedPaths = ['login', 'signup', 'terms', 'privacy', 'about', 'pricing', 'api', 'invite'];
    if (pathSegments.length === 1 && !reservedPaths.includes(pathSegments[0])) {
      return pathSegments[0];
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * SPT-41 — extract an invite token from a referral magic-link.
 *
 * Supported URL formats:
 * - https://quotepilot.com/invite/<token>
 * - quotepilot://invite/<token>
 *
 * Returns the token (hex string) or null if the URL doesn't match.
 */
export function extractInviteTokenFromUrl(url: string): string | null {
  try {
    if (url.startsWith('quotepilot://')) {
      const path = url.replace('quotepilot://', '').replace(/^\/+/, '');
      const segments = path.split('/').filter(Boolean);
      if (segments.length === 2 && segments[0] === 'invite') return segments[1];
      return null;
    }
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 2 && segments[0] === 'invite') return segments[1];
    return null;
  } catch {
    return null;
  }
}
