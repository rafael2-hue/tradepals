/**
 * WEB-412 — shared free/personal email-domain denylist.
 *
 * Company-first signup requires a company-domain email. This denylist is the
 * single source of truth, imported by BOTH the client (signup form, instant
 * feedback) and the server (`signUpCompany`, authoritative hard-reject) so the
 * rule can't drift between the two sides.
 *
 * It only ever blocks the "Company email" FIELD on email/password signup. OAuth
 * (Continue with Google / Apple) is intentionally exempt — those are identity
 * providers, and rejecting a personal Google account would strand a legitimate
 * owner who signs in with one.
 */
export const CONSUMER_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  // The domains named in the ticket
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "yahoo.com",
  "icloud.com",
  "live.com",
  "aol.com",
  "gmx.com",
  "gmx.co.uk",
  "gmx.net",
  "gmx.de",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "me.com",
  "mac.com",
  "msn.com",
  // Common UK / ISP personal mailboxes electricians actually use
  "hotmail.co.uk",
  "outlook.co.uk",
  "yahoo.co.uk",
  "live.co.uk",
  "btinternet.com",
  "btopenworld.com",
  "sky.com",
  "talktalk.net",
  "virginmedia.com",
  "ntlworld.com",
  "blueyonder.co.uk",
  "tiscali.co.uk",
  "aol.co.uk",
  // Other widespread free providers
  "yahoo.co.in",
  "ymail.com",
  "rocketmail.com",
  "zoho.com",
  "yandex.com",
  "yandex.ru",
  "mail.com",
  "mail.ru",
  "inbox.com",
  "fastmail.com",
  "hey.com",
  "tutanota.com",
  "tutanota.de",
  "tuta.io",
  "hushmail.com",
  "protonmail.ch",
]);

/** The bare domain of an email, lowercased. `null` if it doesn't parse. */
export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 0) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain.includes(".") ? domain : null;
}

/**
 * True if the email is on a free/personal provider (i.e. NOT a company domain).
 * A malformed / empty email returns false here — required/format validation is
 * handled separately; this predicate answers only "is this a consumer domain?".
 */
export function isConsumerEmailDomain(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain) return false;
  return CONSUMER_EMAIL_DOMAINS.has(domain);
}

/** The one canonical rejection message, shared client + server. */
export const COMPANY_EMAIL_ERROR =
  "Use your company email address — personal inboxes (Gmail, Outlook, iCloud, etc.) aren't accepted.";
