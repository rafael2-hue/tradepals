import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Alert, LayoutChangeEvent, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { tabBarVisibility } from '../lib/tabBarVisibility';
import { useAuth } from '../contexts/AuthContext';
import { generateUUID } from '../lib/utils';
import { saveJob } from '../lib/storage';
import type { Job } from '../types/job';
import type { Quote } from '../types/quote';
import { LinearGradient } from 'expo-linear-gradient';

// SPT-90 — iOS-style pill: white outer capsule, light-grey inner capsule
// for the active tab, blue icon + label on active, black on inactive,
// labels always visible.
// SPT-90 — Files-app style: same filled icon for active and inactive,
// only the color changes (blue vs black). Solid glyphs throughout.
const ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  // SPT-166 — Home replaces Quote as the first tab.
  Home: 'home',
  Certs: 'document-text',
  Jobs: 'briefcase',
  // SPT-70 — Referrals replaces Support in the primary nav.
  // SPT-202 — surfaced as "Network" with a share/hand-off icon so
  // the tab reads as "pass leads to other traders" not "claim your
  // affiliate cut".
  Network: 'share-social',
};

// SPT-218 — recursive walk through nested navigation state. Returns
// true only if every level (the focused tab + every focused descendant
// stack) is at index 0. Anything past the root collapses the pill.
function isAtTabRoot(state: any): boolean {
  if (!state) return true;
  if (typeof state.index !== 'number') return true;
  if (state.index !== 0) return false;
  return isAtTabRoot(state.routes?.[state.index]?.state);
}

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const isDark = colors.bg.screen === '#1C1C1E';
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const slideX = useRef(new Animated.Value(0)).current;
  const tabLayouts = useRef<{ x: number; width: number }[]>([]);
  const [ready, setReady] = useState(false);
  // SPT-101 — scroll-aware hide/reveal. translateY drives the slide-out
  // animation; subscribed to the global tabBarVisibility store updated by
  // useScrollToHideTabBar() on any tab-root scroll surface.
  // SPT-188 — same channel is now used by creation screens (OfficialQuote,
  // EICRSectionHub) so the pill animates out when the user enters a form
  // that needs the bottom space, instead of snap-disappearing via
  // tabBarStyle: display:'none'. opacity fades alongside translateY for a
  // softer disappearance.
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!ready) return;
    const layout = tabLayouts.current[state.index];
    if (!layout) return;
    Animated.spring(slideX, {
      toValue: layout.x,
      useNativeDriver: false,
      tension: 68,
      friction: 12,
    }).start();
  }, [state.index, ready]);

  // Reset to visible whenever the active tab changes — switching tabs
  // shouldn't leave the bar stuck off-screen from the previous tab's
  // last scroll position.
  useEffect(() => {
    tabBarVisibility.reset();
  }, [state.index]);

  // SPT-218 — single source of truth for visibility. Recursively walk
  // the focused tab's nested nav state: if EVERY level sits at index
  // 0, we're on a tab-root surface and the pill should be visible.
  // Anything pushed (native stack, modal, pageSheet) puts the inner
  // state past index 0, which collapses the pill. This replaces the
  // four prior overlapping mechanisms (declarative `hideTabOnSubScreens`
  // at the navigator level, per-screen `tabBarVisibility.set(true)` in
  // useFocusEffect, explicit `parent.setOptions({ tabBarStyle:
  // display:'none' })` in detail screens, and the early-return null in
  // this component). Now there's nothing for new screens to remember:
  // pushing into a stack hides the pill automatically.
  const focusedRoute = state.routes[state.index];
  const navAtRoot = isAtTabRoot(focusedRoute.state);

  // Combined hidden state: scroll-down (subscribers via tabBarVisibility,
  // SPT-101) OR away-from-tab-root nav state. Animated translateY +
  // opacity are driven from this single boolean so the pill always
  // ends up in the right place regardless of which signal flipped.
  const [scrollHidden, setScrollHidden] = useState(tabBarVisibility.get());
  useEffect(() => tabBarVisibility.subscribe(setScrollHidden), []);
  const hidden = !navAtRoot || scrollHidden;

  useEffect(() => {
    const HIDDEN_OFFSET = 120; // pill height + safe-area buffer
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: hidden ? HIDDEN_OFFSET : 0,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: hidden ? 0 : 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [hidden, translateY, opacity]);

  const handleTabLayout = (index: number, e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    tabLayouts.current[index] = { x, width };
    if (tabLayouts.current.filter(Boolean).length === state.routes.length) {
      const layout = tabLayouts.current[state.index];
      if (layout) {
        slideX.setValue(layout.x);
        setReady(true);
      }
    }
  };

  const indicatorWidth = tabLayouts.current[state.index]?.width ?? 0;

  const { user } = useAuth();

  const handleCreate = async (event: string) => {
    if (event === 'newInvoice') {
      // SPT-162 — open the OfficialQuote (invoice builder) directly with
      // a blank draft job. The job is persisted up-front so the screen's
      // saveOfficialQuote / sendInvoice UPDATE calls land on a real row;
      // an empty draft lives in JobsList until completed or swiped away.
      if (!user?.id) {
        Alert.alert('Sign in required', 'Sign in to create an invoice.');
        return;
      }
      const blankQuote: Quote = {
        customer_name: '',
        job_summary: '',
        line_items: [],
        total_estimate_low: 0,
        total_estimate_high: 0,
        notes: '',
        urgency: '',
        timestamp: new Date().toISOString(),
      };
      const job: Job = {
        id: generateUUID(),
        conversation: [],
        quote: blankQuote,
        equipment: [],
        paymentStatus: 'unpaid',
        createdAt: Date.now(),
        source: 'manual',
        quoteStage: 'final',
        invoiceStatus: 'none',
      };
      const ok = await saveJob(job, user.id);
      if (!ok) {
        Alert.alert('Could not start invoice', 'Please try again.');
        return;
      }
      navigation.navigate('Jobs', { screen: 'OfficialQuote', params: { job } } as never);
    } else if (event === 'eicr' || event === 'eic' || event === 'meiwc') {
      navigation.navigate('Certs', {
        screen: 'EICRSectionHub',
        params: { certificateType: event },
      } as never);
    }
  };

  // SPT-216 — MenuView opens a native iOS UIMenu, which doesn't go
  // through React Native's responder chain. If the GlobalSearchBar
  // up top has the TextInput focused, tapping "+" used to open the
  // menu while the keyboard stayed up underneath. We hook the touch
  // *before* MenuView's native gesture recogniser via
  // onStartShouldSetResponder (returns false so the gesture
  // continues into MenuView) and dismiss the keyboard there.
  const dismissKeyboardOnTouch = () => {
    Keyboard.dismiss();
    return false;
  };

  const plusButton = (
    <View onStartShouldSetResponder={dismissKeyboardOnTouch}>
    <MenuView
      key="__plus"
      title="Create"
      onPressAction={({ nativeEvent }) => handleCreate(nativeEvent.event)}
      shouldOpenOnLongPress={false}
      actions={[
        { id: 'newInvoice', title: 'New Invoice' },
        {
          id: 'newCertificate',
          title: 'New Certificate',
          subactions: [
            { id: 'eicr', title: 'EICR' },
            { id: 'eic', title: 'EIC' },
            { id: 'meiwc', title: 'MEIWC' },
          ],
        },
      ]}
    >
      {/* SPT-208 — "+" used to protrude above the pill (FAB-style).
          Now an inline tab item the same height as the others — same
          paddingVertical, same icon size, same label baseline — so
          the pill reads as a uniform pill row instead of having a
          circle stick out the top. The action is unchanged: tap
          opens the "Create" menu (New Invoice / New Certificate). */}
      <TouchableOpacity
        key="__plus"
        style={styles.tab}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel="Create"
      >
        <Ionicons name="add" size={30} color={colors.nav.inactiveIcon} />
        <Text style={[styles.label, { color: colors.nav.inactiveLabel }]}>Create</Text>
      </TouchableOpacity>
    </MenuView>
    </View>
  );

  return (
    <Animated.View
      // SPT-218 — when the pill is animated out (off-tab-root or
      // scrolled away), `pointerEvents="none"` so the invisible bar
      // doesn't swallow taps that should land on the screen below.
      pointerEvents={hidden ? 'none' : 'auto'}
      style={[
        styles.outer,
        // SPT-69 v3 — pill should hover *just above* the home indicator
        // line, not touch it. v2 (insets.bottom * 0.4) was too aggressive
        // and the pill collided with the indicator. Files keeps ~70% of
        // the safe-area inset as breathing room.
        { paddingBottom: insets.bottom > 0 ? insets.bottom * 0.7 : 8 },
        { transform: [{ translateY }], opacity },
      ]}
    >
      <View style={styles.pillWrapper}>
        {/* SPT-207 — soft halo behind the pill so busy content (camera
            feed, full-bleed photos, maps) softens out *around* the pill
            without altering the pill's own opacity. v2: dialled way
            back from the original (intensity 40, systemMaterial tint,
            16px outset) — that read as a visible grey ring on light
            content. Now: very low intensity, plain `light` tint, and
            a tight 6px outset so the halo barely registers — only
            does work when there's busy content directly behind. iOS
            only — Android's fallback is a flat tint that wouldn't
            read as a halo. */}
        {/* SPT-207 v7 — soft grey halo with a vertical gradient:
            transparent at the top (so it dissolves into the page
            behind the pill) and a soft grey at the bottom (so it
            reads as a subtle backplate covering the home-indicator
            gap). NAB-style rounded rectangle, ~28px corner radius. */}
        {/* SPT-214 — halo is grey-on-light only. In dark mode the soft
            grey gradient reads as a visible light blob against the
            dark screen and looks heavy / out of place, so we drop it
            entirely and rely on the pill's own bg.card vs bg.screen
            contrast for separation. */}
        {!isDark && (
          <LinearGradient
            colors={['rgba(180,180,190,0)', 'rgba(180,180,190,0.4)']}
            style={styles.haloBlur}
            pointerEvents="none"
          />
        )}

        <View style={styles.pill}>
        {ready && (
          <Animated.View
            style={[
              styles.indicator,
              {
                width: indicatorWidth,
                transform: [{ translateX: slideX }],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const iconName = ICON_MAP[route.name] ?? 'ellipse';
          const label = route.name;

          const onPress = () => {
            // SPT-216 — dismiss any active keyboard before changing
            // tabs so the keyboard doesn't carry over to the
            // destination screen.
            Keyboard.dismiss();
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          const tabEl = (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
              activeOpacity={0.6}
              onLayout={(e) => handleTabLayout(index, e)}
            >
              <Ionicons
                name={iconName}
                size={26}
                color={focused ? colors.payment : colors.nav.inactiveIcon}
              />
              <Text
                style={[
                  styles.label,
                  { color: focused ? colors.payment : colors.nav.inactiveLabel },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );

          // Inject the create-action "+" between Certs (idx 1) and Jobs (idx 2)
          if (index === 1) {
            return (
              <React.Fragment key={route.key}>
                {tabEl}
                {plusButton}
              </React.Fragment>
            );
          }
          return tabEl;
        })}
        </View>
      </View>
    </Animated.View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // SPT-69 v2 — tighten the gap above the home indicator so the pill
    // sits closer to the bottom of the screen, matching iOS Files / Mail.
    paddingTop: 4,
    alignItems: 'center',
  },
  // SPT-69 v3 — pill matches the iOS Files look (no border, soft shadow,
  // pure white) but icons + labels scale up to Apple's typical bottom-bar
  // sizing (~26pt icons, ~12pt labels). Pill height grows with content.
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.bg.card,
    borderRadius: radii.pill,
    paddingVertical: 5,
    paddingHorizontal: 6,
    gap: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    // SPT-214 — shadow dropped to zero in dark mode. A black shadow
    // at 0.08 against the dark screen bg is invisible AND tints the
    // pill edges grey when partially rendered. In dark mode the
    // bg.card / bg.screen contrast + hairline border provide the
    // separation. Light mode keeps the soft 0.08 lift from SPT-207.
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: colors.bg.screen === '#1C1C1E' ? 0 : 0.08,
    shadowRadius: 14,
    elevation: colors.bg.screen === '#1C1C1E' ? 0 : 4,
  },
  // SPT-207 — wraps the pill so the halo can size itself off the
  // pill's intrinsic dimensions instead of a hardcoded width.
  pillWrapper: {
    position: 'relative',
  },
  // SPT-207 v3 — halo offset DOWN so its top edge sits roughly at
  // the pill's vertical midpoint. The upper half is hidden behind
  // the (opaque) pill — what the user actually sees is a soft blur
  // extending below the pill, covering the gap between the pill
  // and the home indicator. No visible halo edge above the pill so
  // the top reads cleanly. Bottom extension is generous (-32) so
  // the blur fades into the home-indicator area smoothly.
  // SPT-207 v6 — soft grey rounded-rectangle halo (NAB style). Same
  // colour as bg.screen so it disappears against the page on light
  // surfaces and reads as a subtle grey frame against busy content
  // (photos, camera feed). 0.85 opacity, 28px corner radius for the
  // squarer NAB look. Extends 16px outside the pill on the top + sides
  // and 36px below to cover the home-indicator gap.
  haloBlur: {
    position: 'absolute',
    top: 0,
    left: -16,
    right: -16,
    bottom: -36,
    borderRadius: 28,
  },
  indicator: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.screen,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    gap: 2,
  },
  label: {
    ...typography.tiny,
    fontWeight: '600',
    fontSize: 12,
  },
});
