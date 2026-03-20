import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { colors } from '../constants/colors';

const ICON_MAP: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Quote: { active: 'cash', inactive: 'cash-outline' },
  Certs: { active: 'document-text', inactive: 'document-text-outline' },
  Jobs: { active: 'briefcase', inactive: 'briefcase-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  // Hide when any focused route sets tabBarStyle.display = 'none'
  const focusedRoute = state.routes[state.index];
  const focusedDescriptor = descriptors[focusedRoute.key];
  const tabBarStyle = focusedDescriptor.options.tabBarStyle as { display?: string } | undefined;
  if (tabBarStyle?.display === 'none') return null;

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.pillWrapper}>
        <BlurView intensity={60} tint="light" style={styles.blur} />
        <View style={styles.pillContent}>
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
                activeOpacity={0.7}
              >
                <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                  <Ionicons
                    name={iconName}
                    size={22}
                    color={focused ? colors.nav.activeIcon : colors.nav.inactiveIcon}
                  />
                </View>
                <Text
                  style={[
                    styles.label,
                    { color: focused ? colors.nav.activeLabel : colors.nav.inactiveLabel },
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
    marginHorizontal: 16,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  blur: {
    ...StyleSheet.absoluteFillObject,
  },
  pillContent: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconWrap: {
    width: 48,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: 'rgba(249,105,0,0.12)',
  },
  label: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
  },
});
