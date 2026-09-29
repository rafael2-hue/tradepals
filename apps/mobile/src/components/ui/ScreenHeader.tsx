import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { useTheme } from '../../contexts/ThemeContext';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';

interface ScreenHeaderProps {
  title: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  transparent?: boolean;
}

export default function ScreenHeader({
  title,
  onBack,
  rightAction,
  transparent = false,
}: ScreenHeaderProps) {
  const colors = useColors();
  const { effective } = useTheme();
  const insets = useSafeAreaInsets();
  // SPT-150 — header surface (BlurView in light, solid bg.elevated in
  // dark) extends ABOVE its layout box into the status-bar inset so
  // the top of the screen reads as one continuous strip rather than a
  // black-grey-black sandwich.
  const styles = useMemo(
    () => makeStyles(colors, effective),
    [colors, effective],
  );
  return (
    <View style={styles.headerOuter}>
      {/* Surface fill extends ABOVE the header's layout box up into the
          safe-area inset, so the status-bar zone shares the header's
          surface as one continuous strip. (SPT-150) */}
      {!transparent && effective === 'dark' && (
        <View
          style={[
            styles.fillExtended,
            { top: -insets.top, height: insets.top + 58 },
          ]}
        />
      )}
      {!transparent && effective !== 'dark' && (
        <BlurView
          intensity={80}
          tint="light"
          style={[
            styles.blurExtended,
            { top: -insets.top, height: insets.top + 58 },
          ]}
        />
      )}
      <View style={[styles.header, !transparent && styles.bordered]}>
        <View style={styles.left}>
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              style={styles.backButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.right}>{rightAction}</View>
      </View>
    </View>
  );
}

const makeStyles = (
  colors: ReturnType<typeof useColors>,
  scheme: 'light' | 'dark',
) => StyleSheet.create({
  headerOuter: {
    zIndex: 10,
    // overflow MUST be visible so the absolute fill below can extend
    // above the layout box into the safe-area inset. (SPT-150)
    overflow: 'visible',
  },
  fillExtended: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: colors.bg.elevated,
  },
  blurExtended: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 58,
    paddingHorizontal: spacing.lg,
  },
  bordered: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
  },
  left: {
    width: 40,
    alignItems: 'flex-start',
  },
  // SPT-223 - matched the left slot's 40pt baseline so the flex:1 title
  // zone is balanced even when `rightAction` is absent. Without a
  // minWidth here, the right slot collapsed to 0pt and the title ended
  // up 20pt right of the true screen centre (the Settings-page lean
  // shown in the SPT-223 image). When `rightAction` is wider than
  // 40pt, the slot grows past minWidth and the title shifts left to
  // avoid overlap - iOS-style behaviour.
  right: {
    minWidth: 40,
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    ...typography.h3,
    color: colors.text.primary,
  },
  // SPT-223 follow-up — shrunk from 40 to 34 to match the new IconButton
  // baseline. The icon glyph above is also smaller (24 -> 20) so the
  // chevron still fills the circle proportionally.
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: scheme === 'dark' ? colors.bg.input : 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
});
