/**
 * Hook neutered — scroll-aware tab bar (SPT-101) caused too many
 * "pill disappears for no reason" complaints. Rafael's preference is
 * to keep the pill visible at all times on tab roots, regardless of
 * scroll position.
 *
 * Left as a no-op so existing call sites + spread props still work
 * without an app-wide sweep. Returns an empty handler set; calling
 * code can keep `{...hideOnScroll}` on FlatLists with no effect.
 */
export function useScrollToHideTabBar() {
  return {} as { onScroll?: undefined; scrollEventThrottle?: undefined };
}
