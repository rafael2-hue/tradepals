// Google Ads sign-up conversion. Accounts are created inside server actions and the OAuth
// callback, where the browser's Google tag can't see them. So the server drops this short-lived
// cookie when a new account is made, and <SignupConversion> (root layout) turns it into one
// `sign_up` event on the GTM dataLayer on the next page, then clears it. In GTM a Custom Event
// trigger on `sign_up` fires the Google Ads conversion tag.
//
// Isomorphic: a constant only, safe to import from client or server.

export const SIGNUP_COOKIE = "tp_signup";
