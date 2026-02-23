import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';

function Row({ icon, label, value, onPress }: { icon?: string; label: string; value: string; onPress?: () => void }) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.5 : 1}
    >
      <View style={styles.rowLeft}>
        {icon && (
          <View style={styles.rowIconWrap}>
            <Ionicons name={icon as any} size={18} color={colors.text.secondary} />
          </View>
        )}
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <View style={styles.rowRight}>
        <Text style={[styles.rowValue, onPress && styles.rowValueTappable]}>{value}</Text>
        {onPress && (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.text.tertiary}
            style={{ marginLeft: spacing.xs }}
          />
        )}
      </View>
    </TouchableOpacity>
  );
}

export default function SupportScreen() {
  const { electrician } = useAuth();
  const phone = electrician?.phone;
  const email = electrician?.email;
  const businessName = electrician?.business_name ?? 'QuotePilot';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Title */}
        <Text style={styles.pageTitle}>Support</Text>
        <Text style={styles.subtitle}>
          We're here to help. Reach out anytime.
        </Text>

        {/* Contact Section */}
        <Text style={styles.sectionHeader}>CONTACT</Text>
        <View style={styles.card}>
          {phone ? (
            <>
              <Row
                icon="call-outline"
                label="Phone"
                value={phone}
                onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
              />
              <View style={styles.separator} />
            </>
          ) : null}
          {email ? (
            <Row
              icon="mail-outline"
              label="Email"
              value={email}
              onPress={() => Linking.openURL(`mailto:${email}`)}
            />
          ) : null}
          {!phone && !email && (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>No contact details set</Text>
            </View>
          )}
        </View>

        {/* Help Section */}
        <Text style={styles.sectionHeader}>HELP</Text>
        <View style={styles.card}>
          <Row
            icon="information-circle-outline"
            label="App Version"
            value="1.0.0"
          />
          <View style={styles.separator} />
          <Row
            icon="flag-outline"
            label="Report an Issue"
            value=""
            onPress={() => Linking.openURL('mailto:support@quotepilot.com?subject=App%20Issue')}
          />
        </View>
        <Text style={styles.footnote}>
          Need help? Email us and we'll get back to you within 24 hours.
        </Text>

        {/* CTA */}
        <TouchableOpacity
          style={styles.ctaButton}
          activeOpacity={0.8}
          onPress={() => Linking.openURL('mailto:support@quotepilot.com')}
        >
          <Ionicons name="chatbubble-outline" size={18} color={colors.text.inverse} style={{ marginRight: spacing.sm }} />
          <Text style={styles.ctaText}>Contact Support</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    paddingHorizontal: layout.screenPadding,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    paddingHorizontal: layout.screenPadding,
    lineHeight: 22,
  },
  sectionHeader: {
    ...typography.overline,
    color: colors.text.tertiary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.sectionGap,
    paddingBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginHorizontal: layout.screenPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.cardPadding,
    paddingVertical: spacing.lg,
    minHeight: 52,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIconWrap: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowLabel: {
    ...typography.body,
    color: colors.text.primary,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowValue: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  rowValueTappable: {
    color: colors.text.primary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: layout.cardPadding,
  },
  emptyRow: {
    paddingHorizontal: layout.cardPadding,
    paddingVertical: spacing.lg,
    minHeight: 52,
    justifyContent: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.text.tertiary,
  },
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },
  ctaButton: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.xxxl,
  },
  ctaText: {
    ...typography.button,
    color: colors.text.inverse,
  },
});
