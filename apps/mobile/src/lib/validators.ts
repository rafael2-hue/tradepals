// SPT-187 — shared input validators. Email regex matches the
// server-side coercion in send-invoice + push-to-freeagent so client
// and server agree on what counts as valid.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string | null | undefined): email is string {
  return typeof email === 'string' && EMAIL_RE.test(email.trim());
}

/**
 * Returns null if the email is valid OR empty (callers decide whether
 * empty is allowed). Returns a friendly error string otherwise so it
 * can be rendered inline under the input.
 */
export function emailValidationError(
  email: string | null | undefined,
  required = false,
): string | null {
  const trimmed = (email ?? '').trim();
  if (!trimmed) return required ? 'Email is required.' : null;
  if (!EMAIL_RE.test(trimmed)) {
    return 'That doesn’t look like an email address — needs an @ and a domain.';
  }
  return null;
}

const PHONE_RE = /^[+\d][\d\s\-()]{6,}$/;

export function isValidPhone(phone: string | null | undefined): phone is string {
  return typeof phone === 'string' && PHONE_RE.test(phone.trim());
}

export function phoneValidationError(
  phone: string | null | undefined,
  required = false,
): string | null {
  const trimmed = (phone ?? '').trim();
  if (!trimmed) return required ? 'Phone is required.' : null;
  if (!PHONE_RE.test(trimmed)) {
    return 'Phone number looks incomplete.';
  }
  return null;
}
