/**
 * Single source of truth for the app-store listing URLs used across the
 * marketing site + invite landing page (SPT-396).
 *
 * App Store: the live TradePals listing (Apple ID 6759353111). On an iPhone
 * this opens the product page — "Get" for new users, "Open" if installed.
 * Apple geo-routes non-GB devices to their local storefront automatically.
 *
 * Play Store: Android is not launched yet (assetlinks deferred), but the
 * invite page's Android branch references it, so it's kept here to degrade
 * gracefully the moment the listing goes live.
 */
export const APP_STORE_URL = "https://apps.apple.com/gb/app/tradepals/id6759353111";
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.quotepilot.app";

/**
 * Where the marketing CTAs point.
 *
 * `APP_ORIGIN` is the control centre's own origin — the SOFTWARE lives there,
 * and `proxy.ts` hands `/dashboard` and `/onboarding` over to it.
 *
 * Sign-up and sign-in are deliberately **relative**. A visitor reading
 * tradepals.co who taps "Get started free" stays on tradepals.co to register;
 * the domain changes once, when they actually enter the product (founder call,
 * 25 Aug 2026). Absolute `https://app.tradepals.co/signup` links are what used
 * to bounce them onto the subdomain a step early — don't reintroduce them.
 *
 * The session survives the later hand-off because the auth cookie is scoped to
 * `.tradepals.co` (lib/supabase/cookie-domain.ts).
 */
export const APP_ORIGIN = "https://app.tradepals.co";
export const APP_LOGIN_URL = "/login";
export const APP_SIGNUP_URL = "/signup";
