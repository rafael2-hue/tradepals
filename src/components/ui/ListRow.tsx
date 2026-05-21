import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

/** SPT-206 v2 — semantic status surfaced on the lead avatar's bottom-right
 *  corner using a small geometric shape. Used everywhere a lead is
 *  rendered (Home recent leads, Jobs list, search dropdown).
 *
 *    - paid     → solid green circle
 *    - sent     → solid blue square
 *    - pending  → hollow orange ring
 *    - refunded → red diamond (rotated square)
 *    - none     → no overlay (default forward-arrow chevron)
 */
export type AvatarStatus = 'paid' | 'sent' | 'pending' | 'refunded' | 'none';

/** Map a Job.paymentStatus to the avatar status. Centralised so every
 *  list view that renders a lead row picks the same shape + colour. */
export function paymentStatusToAvatarStatus(status: string): AvatarStatus {
  switch (status) {
    case 'paid':
    case 'captured':
    case 'released':
      return 'paid';
    case 'invoiced':
    case 'held':
      return 'sent';
    case 'refunded':
      return 'refunded';
    case 'unpaid':
    case 'requested':
    case 'accepted':
      return 'pending';
    default:
      return 'none';
  }
}

interface ListRowProps {
  title: string;
  subtitle?: string;
  rightLabel?: string;
  rightSublabel?: string;
  statusColor?: string;
  badge?: React.ReactNode;
  /** SPT-206 — Revolut-style avatar circle with initials on the left.
   *  When provided, a coloured circle (deterministic palette per name)
   *  with a status shape overlapping the bottom-right is rendered
   *  ahead of the title. Pass derived initials like "JL" for "Josh
   *  Lambert". */
  avatarInitials?: string;
  /** Override which shape lives at the bottom-right of the avatar.
   *  Defaults to a forward-arrow chevron if avatarInitials is set
   *  but no status is given. */
  avatarStatus?: AvatarStatus;
  onPress?: () => void;
  separator?: boolean;
  style?: ViewStyle;
}

// SPT-206 v3 — avatar circles are now uniformly grey. The only
// colourful element on the row is the small status shape on the
// avatar's bottom-right corner, so colour stays a meaningful signal
// (paid / sent / pending / refunded) rather than decorative noise.
// iOS systemGray reads clearly with white initials in both light
// and dark themes.
const AVATAR_BG = '#8E8E93';

// Status-shape palette — solid, simple geometric primitives so the
// status reads at a glance without competing with the avatar.
const STATUS_COLORS = {
  paid: '#22C55E',     // green
  sent: '#3B82F6',     // blue
  pending: '#F97316',  // orange
  refunded: '#EF4444', // red
};

function AvatarStatusOverlay({
  status,
  colors,
}: {
  status: AvatarStatus;
  colors: ReturnType<typeof useColors>;
}) {
  // Default forward-arrow chevron when no semantic status is set.
  if (status === 'none') {
    return (
      <View style={[overlayBase(colors), { backgroundColor: colors.text.primary }]}>
        <Ionicons name="arrow-forward" size={9} color={colors.bg.card} />
      </View>
    );
  }

  const tint = STATUS_COLORS[status];

  if (status === 'paid') {
    // Solid filled circle — bigger inner dot for clear "paid" read.
    return (
      <View style={[overlayBase(colors), { backgroundColor: tint }]} />
    );
  }
  if (status === 'sent') {
    // Solid blue rounded square — flat geometric primitive.
    return (
      <View
        style={[
          overlayBase(colors),
          { backgroundColor: tint, borderRadius: 3 },
        ]}
      />
    );
  }
  if (status === 'pending') {
    // Hollow orange ring — empty inside to read as "not yet done".
    return (
      <View
        style={[
          overlayBase(colors),
          {
            backgroundColor: colors.bg.card,
            borderColor: tint,
            borderWidth: 2,
          },
        ]}
      />
    );
  }
  if (status === 'refunded') {
    // Rotated square — diamond shape for the negative-action read.
    return (
      <View
        style={[
          overlayBase(colors),
          {
            backgroundColor: tint,
            borderRadius: 2,
            transform: [{ rotate: '45deg' }],
          },
        ]}
      />
    );
  }
  return null;
}

function overlayBase(colors: ReturnType<typeof useColors>): ViewStyle {
  return {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.bg.card,
  };
}

export default function ListRow({
  title,
  subtitle,
  rightLabel,
  rightSublabel,
  statusColor,
  badge,
  avatarInitials,
  avatarStatus = 'none',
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
        {avatarInitials && (
          <View style={styles.avatarWrap}>
            <View style={[styles.avatar, { backgroundColor: AVATAR_BG }]}>
              <Text style={styles.avatarInitials}>{avatarInitials}</Text>
            </View>
            <AvatarStatusOverlay status={avatarStatus} colors={colors} />
          </View>
        )}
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
    // SPT-272 — accessibilityLabel derived from title + subtitle + the
    // right-side label (price / cert type / date) so screen-reader
    // users hear the full row context in one announcement.
    const a11yLabel = [title, subtitle, rightLabel, rightSublabel]
      .filter(Boolean)
      .join(', ');
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.6}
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
  // SPT-206 — Revolut-style avatar circle + tiny forward-arrow badge.
  avatarWrap: {
    width: 40,
    height: 40,
    marginRight: spacing.md,
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.2,
  },
});
