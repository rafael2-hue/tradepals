import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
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
  const styles = useMemo(() => makeStyles(colors, effective), [colors, effective]);
  return (
    <View style={styles.headerOuter}>
      {!transparent && (
        <BlurView
          intensity={80}
          tint={effective === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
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
) => StyleSheet.create({
  headerOuter: {
    zIndex: 10,
    overflow: 'hidden',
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
