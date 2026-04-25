import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { tabBarVisibility } from '../lib/tabBarVisibility';

// SPT-90 — iOS-style pill: white outer capsule, light-grey inner capsule
// for the active tab, blue icon + label on active, black on inactive,
// labels always visible.
// SPT-90 — Files-app style: same filled icon for active and inactive,
// only the color changes (blue vs black). Solid glyphs throughout.
const ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  Quote: 'cash',
  Certs: 'document-text',
  Jobs: 'briefcase',
  // SPT-70 — Referrals replaces Support in the primary nav.
  Referrals: 'paper-plane',
};

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const slideX = useRef(new Animated.Value(0)).current;
  const tabLayouts = useRef<{ x: number; width: number }[]>([]);
  const [ready, setReady] = useState(false);
  // SPT-101 — scroll-aware hide/reveal. translateY drives the slide-out
  // animation; subscribed to the global tabBarVisibility store updated by
  // useScrollToHideTabBar() on any tab-root scroll surface.
  const translateY = useRef(new Animated.Value(0)).current;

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
      Animated.timing(translateY, {
        toValue: hidden ? HIDDEN_OFFSET : 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    });
    return unsub;
  }, [translateY]);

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

  return (
    <Animated.View
      style={[
        styles.outer,
        { paddingBottom: Math.max(insets.bottom, 8) },
        { transform: [{ translateY }] },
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

          return (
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
                size={28}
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
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
    alignItems: 'center',
  },
  // SPT-69 — match the shared IconButton language: white + hairline
  // border + soft shadows.button. Drops the heavy shadows.lg halo.
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.input,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: radii.pill,
    gap: 2,
  },
  label: {
    ...typography.tiny,
    fontWeight: '600',
  },
});
