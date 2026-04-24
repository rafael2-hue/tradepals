import { useCallback, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { tabBarVisibility } from '../lib/tabBarVisibility';

/**
 * SPT-101 — Revolut-style scroll-aware tab bar.
 *
 * Returns an `onScroll` handler to attach to any FlatList / ScrollView on
 * a tab-root screen. Tracks the last scroll offset and flips the global
 * tabBarVisibility hidden / visible based on direction past a threshold:
 *
 *   - Sustained scroll DOWN (Δy > +THRESHOLD) → hide.
 *   - Any scroll UP (Δy < -THRESHOLD) → show.
 *   - Near top (offset < TOP_BAND) → always show.
 *
 * Tiny rubber-band wobbles below the threshold are ignored.
 */

const THRESHOLD = 6;
const TOP_BAND = 60;

export function useScrollToHideTabBar() {
  const lastY = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastY.current;
    lastY.current = y;

    if (y < TOP_BAND) {
      tabBarVisibility.set(false);
      return;
    }
    if (dy > THRESHOLD) {
      tabBarVisibility.set(true);
    } else if (dy < -THRESHOLD) {
      tabBarVisibility.set(false);
    }
  }, []);

  return { onScroll, scrollEventThrottle: 16 };
}
