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
  // Pull the header up by the screen's top safe-area inset and pad
  // its content back down by the same amount. The BlurView (and any
  // border) then covers the full status-bar + header zone as one
  // continuous strip — no more black-grey-black sandwich at the top
  // of stacked screens (SPT-150).
  const styles = useMemo(
    () => makeStyles(colors, effective, insets.top),
    [colors, effective, insets.top],
  );
  return (
    <View style={styles.headerOuter}>
      {!transparent && effective === 'dark' && (
        <View style={[StyleSheet.absoluteFill, styles.darkFill]} />
      )}
      {!transparent && effective !== 'dark' && (
        <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
      )}
      <View style={[styles.header, !transparent && styles.bordered]}>
        <View style={styles.left}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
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
  topInset: number,
) => StyleSheet.create({
  headerOuter: {
    zIndex: 10,
    overflow: 'hidden',
    // Negative top margin pulls the entire header (including BlurView /
    // dark fill) up into the safe-area inset, so the status-bar zone
    // shares the header's surface. Padding inside `header` pushes the
    // back button + title back down past the inset.
    marginTop: -topInset,
    paddingTop: topInset,
  },
  // SPT-150 — solid fill in dark mode. BlurView's resolved tint in dark
  // lands almost exactly on top of colors.bg.card, which made the
  // header, body gap, and first hero card visually blend into one slab.
  // bg.elevated (#2C2C2E) is one notch lighter so there's clear
  // separation between header and the cards beneath.
  darkFill: {
    backgroundColor: colors.bg.elevated,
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
  right: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    ...typography.h3,
    color: colors.text.primary,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: scheme === 'dark' ? colors.bg.input : 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
});
