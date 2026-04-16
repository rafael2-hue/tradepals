import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';

const ICON_MAP: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Quote: { active: 'cash', inactive: 'cash-outline' },
  Certs: { active: 'document-text', inactive: 'document-text-outline' },
  Jobs: { active: 'briefcase', inactive: 'briefcase-outline' },
  Support: { active: 'help-buoy', inactive: 'help-buoy-outline' },
};

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const slideX = useRef(new Animated.Value(0)).current;
  const tabLayouts = useRef<{ x: number; width: number }[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const layout = tabLayouts.current[state.index];
    if (!layout) return;

    // Only the pill indicator slides — icons no longer scale-pop on press
    // (SPT-25). The indicator sliding alone gives enough visual feedback.
    Animated.spring(slideX, {
      toValue: layout.x,
      useNativeDriver: false,
      tension: 68,
      friction: 12,
    }).start();
  }, [state.index, ready]);

  // Visibility checks AFTER all hooks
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
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.pillWrapper}>
        <BlurView intensity={80} tint="light" style={styles.blur} />
        <View style={styles.tint} />
        <View style={styles.pillContent}>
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
            const icons = ICON_MAP[route.name] ?? { active: 'ellipse', inactive: 'ellipse-outline' };
            const iconName = focused ? icons.active : icons.inactive;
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
                  size={22}
                  color={focused ? colors.payment : 'rgba(0,0,0,0.35)'}
                />
                <Text
                  style={[
                    styles.label,
                    { color: focused ? colors.payment : 'rgba(0,0,0,0.3)' },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
  },
  pillWrapper: {
    marginHorizontal: 40,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  blur: {
    ...StyleSheet.absoluteFillObject,
  },
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  pillContent: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 4,
  },
  indicator: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    borderRadius: 18,
    backgroundColor: 'rgba(0,122,255,0.10)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 18,
    gap: 2,
  },
  label: {
    ...typography.tiny,
    fontFamily: typography.labelSm.fontFamily,
    letterSpacing: 0.1,
  },
});
