// Google Ads sign-up conversion. Accounts are created inside server actions and the OAuth
// callback, where the browser's Google tag can't see them. So the server drops this short-lived
// cookie when a new account is made, and <SignupConversion> (root layout) turns it into one
// Google Ads conversion (and a `sign_up` event on the dataLayer, for GTM) on the next page,
// then clears it. The Google tag itself (gtag.js for GOOGLE_ADS_ID) loads in the root layout.
//
// Isomorphic: constants only, safe to import from client or server.

export const SIGNUP_COOKIE = "tp_signup";

/** The Google Ads account's Google tag. Public: it ships in every page's HTML. */
export const GOOGLE_ADS_ID = "AW-18551830874";

/** The "Sign-up" conversion action (Google Ads → Goals → Conversions → Sign-up). */
export const GOOGLE_ADS_SIGNUP_SEND_TO = `${GOOGLE_ADS_ID}/LBlPCLOxqNAdENrymY5F`;
