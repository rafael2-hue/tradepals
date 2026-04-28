import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

interface ListRowProps {
  title: string;
  subtitle?: string;
  rightLabel?: string;
  rightSublabel?: string;
  statusColor?: string;
  badge?: React.ReactNode;
  onPress?: () => void;
  separator?: boolean;
  style?: ViewStyle;
}

export default function ListRow({
  title,
  subtitle,
  rightLabel,
  rightSublabel,
  statusColor,
  badge,
  onPress,
  separator = true,
  style,
}: ListRowProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const content = (
    <View style={[styles.container, style]}>
      {statusColor && <View style={[styles.statusBar, { backgroundColor: statusColor }]} />}
      <View style={[styles.body, statusColor && styles.bodyWithBar]}>
        <View style={styles.left}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {badge}
          </View>
          {subtitle && (
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          )}
        </View>
        <View style={styles.right}>
          {rightLabel && <Text style={styles.rightLabel}>{rightLabel}</Text>}
          {rightSublabel && <Text style={styles.rightSublabel}>{rightSublabel}</Text>}
        </View>
      </View>
      {separator && <View style={styles.separator} />}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.6}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    backgroundColor: colors.bg.card,
    minHeight: 72,
  },
  statusBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  bodyWithBar: {
    paddingLeft: spacing.xl + 4,
  },
  left: {
    flex: 1,
    marginRight: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...typography.label,
    color: colors.text.primary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
  },
  rightLabel: {
    ...typography.label,
    fontFamily: 'Inter_500Medium',
    color: colors.text.primary,
  },
  rightSublabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.xl,
  },
});
