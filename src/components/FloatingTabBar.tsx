import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Alert, LayoutChangeEvent } from 'react-native';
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
  Referrals: 'paper-plane',
};

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useColors();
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

  useEffect(() => {
    const HIDDEN_OFFSET = 120; // pill height + safe-area buffer
    const unsub = tabBarVisibility.subscribe((hidden) => {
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
    });
    return unsub;
  }, [translateY, opacity]);

  const focusedRoute = state.routes[state.index];
  const focusedDescriptor = descriptors[focusedRoute.key];
  const tabBarStyle = focusedDescriptor.options.tabBarStyle as { display?: string } | undefined;
  if (tabBarStyle?.display === 'none') return null;

  const nestedState = focusedRoute.state;
  if (nestedState && typeof nestedState.index === 'number' && nestedState.index > 0) return null;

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

  const plusButton = (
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
      <View style={styles.plusSlot}>
        <TouchableOpacity
          style={styles.plusBtn}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Create"
        >
          {/* SPT-183 follow-up — colors.white was hardcoded, so in
              dark mode the white-on-white FAB rendered the "+" invisible.
              text.inverse flips automatically: white "+" on dark FAB in
              light mode, dark "+" on light FAB in dark mode. */}
          <Ionicons name="add" size={28} color={colors.text.inverse} />
        </TouchableOpacity>
        <Text style={styles.plusLabel}>Create</Text>
      </View>
    </MenuView>
  );

  return (
    <Animated.View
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
                color={focused ? colors.payment : colors.text.primary}
              />
              <Text
                style={[
                  styles.label,
                  { color: focused ? colors.payment : colors.text.primary },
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
    ...shadows.button,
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
  // SPT-162 — Shell-app style: the "+" protrudes above the pill in its
  // own slot, with a "Create" label sitting on the same baseline as the
  // adjacent tab labels.
  plusSlot: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    overflow: 'visible',
  },
  plusBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
    ...shadows.button,
  },
  plusLabel: {
    ...typography.tiny,
    fontWeight: '600',
    fontSize: 12,
    marginTop: 6,
    // SPT-183 follow-up — without an explicit colour the 'Create'
    // label rendered as the default RN black even in dark mode
    // (typography.tiny doesn't set one). Track the active palette so
    // it sits next to the other tab labels with the same contrast.
    color: colors.nav.activeLabel,
  },
});
