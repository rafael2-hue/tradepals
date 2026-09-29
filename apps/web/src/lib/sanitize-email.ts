import DOMPurify from "dompurify";

/**
 * Sanitise an email's HTML body before it's rendered in the Inbox (WEB-184).
 * DOMPurify strips scripts and dangerous markup (no XSS); we also force links to
 * open in a new tab and make remote images privacy-safe (no-referrer + lazy).
 *
 * Client-only — email bodies are fetched and rendered after mount, never during
 * SSR, so `window` is always present when this runs. The guard keeps it inert if
 * it's ever evaluated server-side.
 */
let hooksAdded = false;
function ensureHooks() {
  if (hooksAdded || typeof window === "undefined") return;
  hooksAdded = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer nofollow");
    }
    if (node.tagName === "IMG") {
      node.setAttribute("loading", "lazy");
      node.setAttribute("referrerpolicy", "no-referrer");
    }
  });
}

export function sanitizeEmailHtml(html: string | undefined | null): string {
  if (!html || typeof window === "undefined") return "";
  ensureHooks();
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "link", "meta", "base", "title"],
    FORBID_ATTR: ["srcset", "ping"],
    ALLOW_DATA_ATTR: false,
  });
}
