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
