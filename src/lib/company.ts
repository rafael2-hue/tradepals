/**
 * Single source of truth for the legal-entity details shown in /privacy and /terms.
 *
 * ⚠️ PLACEHOLDERS — fill these from the business before publishing (same set the
 * UK Trader Declaration needs, WEB-3). Do NOT deploy these pages publicly while
 * any `[… — TODO]` value remains, and have a UK solicitor review the copy first.
 */
export const COMPANY = {
  tradingName: "TradePals",
  legalName: "[Legal entity name — TODO]",
  address: "[Registered business address — TODO]",
  companyNumber: "[Companies House number — TODO]",
  icoNumber: "[ICO registration number — TODO]",
  contactEmail: "support@tradepals.co",
  governingLaw: "England and Wales",
  lastUpdated: "June 2026",
} as const;
