/**
 * Single source of truth for the legal-entity details shown in /privacy and /terms.
 *
 * Sole-trader mode: TradePals is operated by an individual, so the legal pages
 * identify the controller by name + contact email (no company number).
 * If TradePals incorporates later, set `legalName` to the registered company
 * name and reintroduce the company-number / registered-office wording.
 */
export const COMPANY = {
  tradingName: "TradePals",
  legalName: "Rafael Joao",
  contactEmail: "support@tradepals.co",
  governingLaw: "England and Wales",
  lastUpdated: "June 2026",
  /** The Terms changed on their own (packages & billing, 30 Sep 2026). */
  termsUpdated: "September 2026",
} as const;
