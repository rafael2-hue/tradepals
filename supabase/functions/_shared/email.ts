// _shared/email.ts — WEB-284: shared, surface-aware email foundation.
//
// One place for the from-address, Reply-To, domain config, surface-aware CTAs and the
// branded shell, so every edge function's email is consistent + on-brand. Adopt this
// (sendEmail + shell + ctaUrl) in each sender instead of hand-rolling the Resend fetch.
//
// ⚠️ This file was reconciled from the DEPLOYED source (prod v46) — the local checkout
// was missing it. The only change vs deployed is the `attachments` support (WEB-389).

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';

// The web Control Center lives at app.tradepals.co. Override via TRADEPALS_DOMAIN for
// staging (e.g. TRADEPALS_DOMAIN=staging.tradepals.co). The apex is the marketing +
// universal-link domain (opens the app if installed, else the site).
export const WEB_DOMAIN = Deno.env.get('TRADEPALS_DOMAIN') ?? 'app.tradepals.co';
export const WEB_BASE = `https://${WEB_DOMAIN}`;
export const MARKETING_BASE = 'https://tradepals.co';
export const SUPPORT_EMAIL = 'support@tradepals.co';
export const FROM_ADDRESS = 'TradePals <noreply@tradepals.co>';
export const BRAND = 'TradePals';

export type Surface = 'web' | 'mobile';

const BLUE = '#007AFF';
const INK = '#0D0D0D';
const MUTED = '#525252';
const FAINT = '#8E8E93';

/** Coerce an arbitrary value into 'web' | 'mobile', defaulting to web (the Control
 *  Center is the primary surface; most transactional emails originate there). */
export function asSurface(v: unknown): Surface {
  return v === 'mobile' ? 'mobile' : 'web';
}

/** Surface-aware primary CTA target. Web → app.tradepals.co (+ optional path).
 *  Mobile → the universal-link/marketing domain (opens the app if installed). */
export function ctaUrl(surface: Surface, opts?: { webPath?: string; mobileUrl?: string }): string {
  if (surface === 'mobile') return opts?.mobileUrl ?? MARKETING_BASE;
  return `${WEB_BASE}${opts?.webPath ?? ''}`;
}

/** Branded primary button (money/CTA blue). */
export function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:${BLUE};color:#fff;text-decoration:none;padding:14px 28px;border-radius:12px;font-size:16px;font-weight:600;">${label}</a>`;
}

/** Small muted heading used above boxed steps/detail. */
export function eyebrow(text: string): string {
  return `<p style="margin:0 0 12px;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:${FAINT};">${text}</p>`;
}

/** Wrap body HTML in the shared branded shell — consistent width, footer with Reply-To. */
export function shell(bodyHtml: string): string {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:40px 24px;color:${INK};">
      ${bodyHtml}
      <hr style="border:none;border-top:1px solid #E5E5EA;margin:32px 0 16px;" />
      <p style="font-size:12px;color:${FAINT};margin:0;line-height:18px;">
        ${BRAND} — the workflow tool for tradesmen.<br/>
        Questions? Just reply to this email, or reach us at
        <a href="mailto:${SUPPORT_EMAIL}" style="color:${MUTED};">${SUPPORT_EMAIL}</a>.
      </p>
    </div>`;
}

/** A document attachment for Resend (WEB-389). `content` is base64 (no data: prefix). */
export type EmailAttachment = { filename: string; content: string };

/** Send a branded email via Resend, with Reply-To baked in (WEB-284 — recipients can
 *  reply; from is noreply@ only). WEB-389 — optional `attachments` (e.g. the invoice
 *  PDF) are threaded through to Resend as `attachments: [{ filename, content }]`.
 *  Non-throwing: returns an ok flag for the caller to log. */
export async function sendEmail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  tag?: string;
  attachments?: EmailAttachment[];
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const tag = opts.tag ?? 'email';
  if (!RESEND_API_KEY) {
    console.warn(`[${tag}] RESEND_API_KEY unset; skipping email`);
    return { ok: false, error: 'no_api_key' };
  }
  try {
    const body: Record<string, unknown> = {
      from: FROM_ADDRESS,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      reply_to: opts.replyTo ?? SUPPORT_EMAIL,
    };
    // WEB-389 — only include attachments when present so unchanged callers behave identically.
    if (opts.attachments && opts.attachments.length > 0) {
      body.attachments = opts.attachments.map((a) => ({ filename: a.filename, content: a.content }));
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error(`[${tag}] email failed:`, res.status, text);
      return { ok: false, status: res.status, error: text };
    }
    return { ok: true, status: res.status };
  } catch (e) {
    console.error(`[${tag}] email threw:`, (e as Error).message);
    return { ok: false, error: (e as Error).message };
  }
}
