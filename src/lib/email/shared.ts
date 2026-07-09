/**
 * Surface-aware email branding foundation (WEB-282 / mirrors WEB-284).
 *
 * ONE source of truth for the bits every transactional email shares: the from /
 * reply-to addresses, the web-app vs app-store CTA targets, the outer shell,
 * the branded footer, and a CTA button. The template builders in
 * `./templates.ts` compose from these so brand + surface logic never drifts
 * per-template.
 *
 * This is a plain, dependency-free module (no Deno, no next/headers, no
 * Resend) so it can be imported from a server component to render previews AND
 * — long term — copied into the mobile repo's `_shared/email.ts` (WEB-284) so
 * the edge functions consume the exact same builders. The two repos can't share
 * a module directly, so until that convergence lands this web copy is the
 * canonical, reviewable definition of what each email should look like.
 *
 * Emails are print/comms artifacts: they always render light and use inline
 * hex (email clients can't rely on CSS variables), so the app's theme tokens +
 * "blue is money-only" rule deliberately do NOT apply inside the HTML here.
 */

export type EmailSurface = "web" | "mobile";

export const EMAIL_SURFACES: EmailSurface[] = ["web", "mobile"];

/** The web control center the recipient signs in to. */
export const WEB_APP_URL =
  process.env.NEXT_PUBLIC_TRADEPALS_APP_URL?.replace(/\/$/, "") || "https://app.tradepals.co";
/** The marketing site / where "get the app" points. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_TRADEPALS_SITE_URL?.replace(/\/$/, "") || "https://tradepals.co";
export const FROM_ADDRESS = "TradePals <noreply@tradepals.co>";
export const REPLY_TO = "support@tradepals.co";

/** Palette used inside the email HTML (kept in sync with the edge-fn templates). */
export const C = {
  ink: "#0D0D0D",
  body: "#525252",
  bodyStrong: "#3A3A3C",
  muted: "#8E8E93",
  fill: "#F2F2F7",
  line: "#E5E5EA",
  blue: "#007AFF",
} as const;

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif";

/** Escape user-supplied text before interpolating into the HTML. */
export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The outer container every template shares. */
export function shell(innerHtml: string, maxWidth = 520): string {
  return `<div style="font-family:${FONT};max-width:${maxWidth}px;margin:0 auto;padding:40px 24px;">${innerHtml}</div>`;
}

/** The primary blue CTA button (the money/action button used across the emails). */
export function ctaButton(href: string, label: string): string {
  return `<a href="${esc(
    href,
  )}" style="display:inline-block;background:${C.blue};color:#fff;text-decoration:none;padding:14px 28px;border-radius:12px;font-size:16px;font-weight:600;">${esc(
    label,
  )}</a>`;
}

/** A small uppercase label used above field values inside the grey boxes. */
export function fieldLabel(text: string): string {
  return `<p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:${C.muted};">${esc(
    text,
  )}</p>`;
}

/** Consistent branded footer (WEB-284) — one line + reply-to hint. */
export function brandFooter(): string {
  return `
    <hr style="border:none;border-top:1px solid ${C.line};margin:32px 0 20px;" />
    <p style="font-size:12px;color:${C.muted};line-height:18px;margin:0;">
      TradePals — the workflow tool for tradesmen. Quote, invoice and certify by voice.<br />
      Reply to this email or reach us at <a href="mailto:${REPLY_TO}" style="color:${C.muted};">${REPLY_TO}</a>.
    </p>`;
}

/** Where the "act on this" CTA points for each surface. */
export function surfaceCta(
  surface: EmailSurface,
  opts: { webPath?: string; universalUrl?: string },
): string {
  // A universal link (e.g. an invite magic link) is the same on both surfaces —
  // it opens the app if installed, else the web fallback. Otherwise web goes to
  // the control center and mobile goes to the store landing.
  if (opts.universalUrl) return opts.universalUrl;
  if (surface === "web") return `${WEB_APP_URL}${opts.webPath ?? ""}`;
  return SITE_URL;
}
