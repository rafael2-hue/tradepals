import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

interface SettingsRowProps {
  label: string;
  // SPT-242 follow-up - optional short description that renders under
  // the label. Use sparingly - reserve for rows where the label alone
  // isn't self-explanatory (e.g. "Accounting" with "Send paid
  // invoices to FreeAgent, Xero, or QuickBooks" underneath).
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  icon?: React.ReactNode;
  destructive?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  separator?: boolean;
  rightContent?: React.ReactNode;
}

export default function SettingsRow({
  label,
  subtitle,
  value,
  onPress,
  showChevron = true,
  icon,
  destructive = false,
  switchValue,
  onSwitchChange,
  separator = true,
  rightContent,
}: SettingsRowProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const content = (
    <View style={[styles.row, separator && styles.separator]}>
      {icon && <View style={styles.icon}>{icon}</View>}
      <View style={styles.labelContainer}>
        <Text style={[styles.label, destructive && styles.destructive]}>{label}</Text>
        {subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {onSwitchChange !== undefined ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: colors.border.default, true: colors.status.success }}
          thumbColor={colors.white}
          ios_backgroundColor={colors.border.default}
        />
      ) : rightContent ? (
        <View style={styles.rightContent}>{rightContent}</View>
      ) : (
        <View style={styles.rightContent}>
          {value && <Text style={styles.value}>{value}</Text>}
          {showChevron && onPress && (
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          )}
        </View>
      )}
    </View>
  );

  if (onPress && !onSwitchChange) {
    // SPT-272 — label + subtitle + value join into one screen-reader
    // announcement (e.g. 'Bank details, ••2345' for a row that
    // shows the last-4 on the right).
    const a11yLabel = [label, subtitle, value].filter(Boolean).join(', ');
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  icon: {
    marginRight: spacing.md,
  },
  labelContainer: {
    flex: 1,
  },
  label: {
    ...typography.body,
    color: colors.text.primary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  destructive: {
    color: colors.status.error,
  },
  rightContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  value: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
});
