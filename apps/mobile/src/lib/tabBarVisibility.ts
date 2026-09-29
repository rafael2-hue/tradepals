/**
 * SPT-101 — global hide/show signal for the FloatingTabBar.
 *
 * Lives outside React so any scroll source (any tab root's FlatList /
 * ScrollView) can flip it without prop-drilling, and the tab bar
 * animates its own translateY in response.
 *
 * Default state: visible. Only scroll-down past threshold flips it
 * hidden; scroll-up flips it back.
 */

type Listener = (hidden: boolean) => void;

let hidden = false;
const listeners = new Set<Listener>();

export const tabBarVisibility = {
  get: () => hidden,
  set(next: boolean) {
    if (next === hidden) return;
    hidden = next;
    listeners.forEach((l) => l(hidden));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  reset() {
    if (hidden) {
      hidden = false;
      listeners.forEach((l) => l(false));
    }
  },
};
