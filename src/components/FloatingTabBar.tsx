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

// Pill visibility: ONLY show on tab roots (HomeScreen, JobsList,
// EICRList, ReferralsHome). Any pushed/deeper screen hides the pill,
// including lead detail pages — Rafael's preference, even though iOS
// native tab bars stay visible on push. To switch tabs from a detail
// page, swipe back to the tab root.
//
// TAB_ROOT_SCREENS maps each tab's route name → the route name that
// lives at the root of that tab's inner stack. Index-based detection
// alone isn't enough because cross-tab navigation like
// `navigate('Certs', { screen: 'EICRSectionHub' })` initialises the
// inner stack with the inner screen at index 0 — index check would
// incorrectly conclude "at root". Matching by route name is robust.
//
// New tab added or root renamed → add the entry here. Failure mode
// if forgotten: pill always shows on that tab (visible regression).
const TAB_ROOT_SCREENS: Record<string, string> = {
  Home: 'Home',             // QuoteStackNavigator → HomeScreen
  Certs: 'EICRList',        // EICRStackNavigator → EICRListScreen
  Jobs: 'JobsList',         // JobsStackNavigator → JobsListScreen
  Network: 'ReferralsHome', // ReferralsStackNavigator → ReferralEarningsScreen
};

// Walk the focused tab's nested state to find the leaf route name —
// the screen the user is actually looking at right now. Returns the
// tab's own route name if no nested state exists yet (lazy init).
function getFocusedLeafName(route: any): string {
  const inner = route?.state;
  if (!inner || typeof inner.index !== 'number') return route?.name;
  return getFocusedLeafName(inner.routes?.[inner.index]);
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

  // Pill shows only when the focused leaf matches the tab's root
  // route name (TAB_ROOT_SCREENS). Anything deeper hides the pill.
  const focusedRoute = state.routes[state.index];
  const focusedLeaf = getFocusedLeafName(focusedRoute);
  const expectedRoot = TAB_ROOT_SCREENS[focusedRoute.name];
  // SPT-239 — when a tab is first visited, its inner stack state is
  // briefly undefined before the nested navigator mounts. In that
  // window getFocusedLeafName falls back to the tab route name itself
  // (e.g. 'Jobs') which fails the strict === 'JobsList' check, and
  // navAtRoot would read false → pill hides on a fresh tab switch.
  // Treat leaf === tab route name as "at the tab's initial route" since
  // that's the only place the user can be before any nested navigation
  // has occurred.
  const navAtRoot = focusedLeaf === expectedRoot || focusedLeaf === focusedRoute.name;

  // Combined hidden state: scroll-down (subscribers via tabBarVisibility,
  // SPT-101) OR away-from-tab-root nav state. Animated translateY +
  // opacity are driven from this single boolean so the pill always
  // ends up in the right place regardless of which signal flipped.
  const [scrollHidden, setScrollHidden] = useState(tabBarVisibility.get());
  useEffect(() => tabBarVisibility.subscribe(setScrollHidden), []);
  // SPT-239 — track index across renders. The state.index-change
  // useEffect below resets tabBarVisibility, but useEffect runs AFTER
  // this render — meaning the post-switch render still reads stale
  // scrollHidden=true from the previous tab's scroll position, hides
  // the pill, and only re-shows it on the next render after the reset
  // listener fires. That flicker is the SPT-239 bug from the user's
  // angle ("I tapped Jobs, pill disappeared"). Detect the tab change
  // during render and override scrollHidden to false for this frame.
  const prevIndexRef = useRef(state.index);
  const tabJustChanged = prevIndexRef.current !== state.index;
  if (tabJustChanged) prevIndexRef.current = state.index;
  const effectiveScrollHidden = tabJustChanged ? false : scrollHidden;
  const hidden = !navAtRoot || effectiveScrollHidden;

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
      // initial: false — same reason as the cert path below: forces the
      // Jobs stack to include JobsList as the underlying route so the
      // OfficialQuote pageSheet slides up over it, instead of being
      // the lone initial route (which kills the slide-up animation).
      navigation.navigate('Jobs', {
        screen: 'OfficialQuote',
        initial: false,
        params: { job },
      } as never);
    } else if (event === 'eicr' || event === 'eic' || event === 'meiwc') {
      // SPT-236 — route to the pageSheet registration so cert
      // creation slides up like the New Invoice flow. `initial: false`
      // is critical: without it, when Certs hasn't been visited yet
      // the inner stack initialises with NewCertificate as its sole
      // route at index 0, and iOS won't play the sheet slide-up
      // animation (pageSheet only animates when PUSHED on top of
      // another screen). With `initial: false`, the stack is set up
      // as [EICRList, NewCertificate] and the sheet slides up over
      // EICRList, just like New Invoice slides up over JobsList.
      navigation.navigate('Certs', {
        screen: 'NewCertificate',
        initial: false,
        params: { certificateType: event },
      } as never);
    } else if (event === 'scanCert') {
      // SPT-323 — pivot path. Electrician brings their own IET-sourced
      // cert (photo or PDF), AI extracts the field schema, user fills
      // digitally. `initial: false` same reason as above (pageSheet
      // needs a non-empty underlying stack to slide up over).
      navigation.navigate('Certs', {
        screen: 'ScanCert',
        initial: false,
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
            { id: 'scanCert', title: 'Scan a cert' },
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
        {/* Halo backplate — covers the gap between the pill and the
            home indicator. v10: gradient-only (no BlurView). BlurView
            produced visible hard rectangular edges that read as a
            "boxed look" at every intensity — the only way to soften
            those edges is a MaskedView gradient mask, which requires
            @react-native-masked-view/masked-view (native rebuild).
            Pure LinearGradient gives a smooth fade in both modes
            with no hard edges; the trade is no actual content blur,
            just a soft tint. Worth it for the aesthetic.
            Light: soft grey, transparent → 0.35.
            Dark:  soft black, transparent → 0.45. */}
        <LinearGradient
          colors={
            isDark
              ? ['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']
              : ['rgba(180,180,190,0)', 'rgba(180,180,190,0.35)']
          }
          style={styles.haloBlurWrap}
          pointerEvents="none"
        />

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
            if (event.defaultPrevented) return;
            if (!focused) {
              navigation.navigate(route.name);
              return;
            }
            // Already on this tab — pop the inner stack back to its
            // root. Matches iOS's default tab-bar behaviour: tapping
            // the active tab returns you to the top of its stack.
            // Without this, tapping Jobs while on JobDetail (or Certs
            // while on EICRSectionHub) was a silent no-op and the user
            // had to swipe-back manually to escape.
            const inner = route.state as any;
            if (inner && typeof inner.index === 'number' && inner.index > 0) {
              navigation.navigate(route.name, {
                screen: inner.routes[0]?.name,
              } as never);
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

          // SPT-222 — order is Home, Jobs, +, Certs, Network. Inject
          // the "+" after idx 1 (Jobs) so it sits in the middle slot.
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
  // Halo backplate shape (shared between light + dark builds). Extends
  // 16px out the sides and 36px below the pill to cover the home-
  // indicator gap. overflow:hidden is what clips the BlurView and the
  // LinearGradient to the rounded shape — without it the blur leaks
  // outside the corners as a hard rectangle.
  haloBlurWrap: {
    position: 'absolute',
    top: 0,
    left: -16,
    right: -16,
    bottom: -36,
    borderRadius: 28,
    overflow: 'hidden',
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
