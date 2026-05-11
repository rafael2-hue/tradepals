// SPT-217 — electrician picks invoice brand colour + icon. Persisted
// to electricians.invoice_brand_color / invoice_brand_icon (migration
// 029) so the guest customer reading the invoice URL gets the right
// branding via the public read.
//
// Sheet UI: small palette of colour swatches + a row of Ionicons
// glyphs. Tap to pick — saves immediately, no Save button needed.

import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

const COLOR_PALETTE = [
  '#007AFF', // iOS blue (default)
  '#0D0D0D', // black
  '#34C759', // green
  '#FF9500', // orange
  '#FF3B30', // red
  '#AF52DE', // purple
  '#FF2D55', // pink
  '#5AC8FA', // sky
];

const ICON_OPTIONS: Array<keyof typeof Ionicons.glyphMap> = [
  'flash',
  'hammer',
  'construct',
  'home',
  'business',
  'briefcase',
  'shield-checkmark',
  'cog',
];

export default function InvoiceBrandingScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, electrician } = useAuth();

  const [brandColor, setBrandColor] = useState<string>('#007AFF');
  const [brandIcon, setBrandIcon] = useState<keyof typeof Ionicons.glyphMap>('flash');

  // Hydrate from current electrician record on mount.
  useEffect(() => {
    const initial = (electrician as any)?.invoice_brand_color;
    const icon = (electrician as any)?.invoice_brand_icon;
    if (initial) setBrandColor(initial);
    if (icon && (ICON_OPTIONS as string[]).includes(icon)) {
      setBrandIcon(icon as keyof typeof Ionicons.glyphMap);
    }
  }, [electrician]);

  const persist = async (next: { color?: string; icon?: string }) => {
    if (!user?.id) return;
    const updates: Record<string, any> = {};
    if (next.color != null) updates.invoice_brand_color = next.color;
    if (next.icon != null) updates.invoice_brand_icon = next.icon;
    await supabase.from('electricians').update(updates).eq('id', user.id);
  };

  const onPickColor = (c: string) => {
    setBrandColor(c);
    persist({ color: c });
  };
  const onPickIcon = (i: keyof typeof Ionicons.glyphMap) => {
    setBrandIcon(i);
    persist({ icon: i });
  };

  return (
    <View style={styles.root}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Invoice branding</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Live preview card — circle with the chosen colour + icon. */}
        <View style={styles.previewCard}>
          <View style={[styles.previewCircle, { backgroundColor: brandColor }]}>
            <Ionicons name={brandIcon} size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.previewLabel}>{electrician?.business_name || 'Your invoices'}</Text>
        </View>

        <Text style={styles.sectionLabel}>COLOUR</Text>
        <View style={styles.swatchRow}>
          {COLOR_PALETTE.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.swatch,
                { backgroundColor: c },
                brandColor === c && styles.swatchSelected,
              ]}
              onPress={() => onPickColor(c)}
              activeOpacity={0.7}
            >
              {brandColor === c && (
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>ICON</Text>
        <View style={styles.iconRow}>
          {ICON_OPTIONS.map((i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.iconSwatch,
                brandIcon === i && {
                  borderColor: brandColor,
                  backgroundColor: brandColor + '12',
                },
              ]}
              onPress={() => onPickIcon(i)}
              activeOpacity={0.7}
            >
              <Ionicons name={i} size={22} color={brandIcon === i ? brandColor : colors.text.primary} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bg.card,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
    },
    sheetTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    closeBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.xxxl,
    },
    previewCard: {
      backgroundColor: colors.bg.input,
      borderRadius: radii.lg,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    previewCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    sectionLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.md,
    },
    swatchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    swatch: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    swatchSelected: {
      borderWidth: 3,
      borderColor: '#FFFFFF',
    },
    iconRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    iconSwatch: {
      width: 44,
      height: 44,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border.light,
      backgroundColor: colors.bg.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
