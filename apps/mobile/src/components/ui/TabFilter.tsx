import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';

interface TabFilterProps {
  tabs: string[];
  activeTab: string;
  onTabChange: (tab: string) => void;
}

/**
 * iOS-style segmented control pill — matches the native
 * UISegmentedControl / ANZ Plus aesthetic.
 *
 * Light grey rounded container. Active segment is a white inner
 * capsule with blue text and a subtle shadow. Inactive segments
 * have dark text sitting directly on the grey background.
 */
export default function TabFilter({ tabs, activeTab, onTabChange }: TabFilterProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const isActive = tab === activeTab;
        return (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onTabChange(tab)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
              {tab}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.bg.input,
    borderRadius: 9,
    padding: 2,
  },
  tab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: colors.bg.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  tabText: {
    ...typography.labelSm,
    color: colors.text.primary,
  },
  tabTextActive: {
    color: colors.payment,
  },
});
