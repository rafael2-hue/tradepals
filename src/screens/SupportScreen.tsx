import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Linking,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as MailComposer from 'expo-mail-composer';

import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';
import {
  ScreenContainer,
  SectionHeader,
  SettingsGroup,
  SettingsRow,
  ProfileAvatarButton,
  IconButton,
} from '../components/ui';

const FAQ_ITEMS = [
  {
    question: 'How do I share my quote link?',
    answer:
      "Go to Settings and tap 'Share Your Quote Link'. You'll get a unique URL to share with customers.",
  },
  {
    question: 'Can I change my pricing?',
    answer:
      'Yes! Go to Settings > Train Your AI to update your hourly rate, services, and other pricing.',
  },
  {
    question: 'How does payment work?',
    answer:
      'You send an invoice to the customer after the job. They pay through the app using Apple Pay, Google Pay, or card. TradePals takes a small fee from the payment.',
  },
];

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);

  return (
    <TouchableOpacity
      style={styles.faqItem}
      onPress={() => setExpanded(!expanded)}
      activeOpacity={0.7}
    >
      <View style={styles.faqHeader}>
        <Text style={styles.faqQuestion}>{question}</Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.text.tertiary}
        />
      </View>
      {expanded && <Text style={styles.faqAnswer}>{answer}</Text>}
    </TouchableOpacity>
  );
}

// SPT-159 — branded alias forwards to rafael@tradepals.co. Use this
// (not the personal Gmail) for any user-facing support entry point.
const SUPPORT_EMAIL = 'support@tradepals.co';

function buildContactBody(electrician: any): string {
  const name = electrician?.business_name || electrician?.contact_name || '';
  const email = electrician?.email || '';
  const trailer = `\n\n---\nSent from TradePals iOS${name ? `\nAccount: ${name}` : ''}${email ? `\nEmail: ${email}` : ''}`;
  return trailer;
}

export default function SupportScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { electrician } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const navigation = useNavigation<any>();
  const canGoBack = navigation.canGoBack();

  const openFeedbackEmail = async (subject: string, bodyIntro: string) => {
    const body = `${bodyIntro}${buildContactBody(electrician)}`;

    // Try the native mail composer first — works on real devices with Mail
    // (or Gmail) configured. Returns false on simulators with no mail account.
    try {
      const isAvailable = await MailComposer.isAvailableAsync();
      if (isAvailable) {
        await MailComposer.composeAsync({
          recipients: [SUPPORT_EMAIL],
          subject,
          body,
        });
        return;
      }
    } catch {
      // fall through to alternates
    }

    // Fall back to mailto: — works when a default mail client is set up.
    const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      const canMailto = await Linking.canOpenURL(mailto);
      if (canMailto) {
        await Linking.openURL(mailto);
        return;
      }
    } catch {}

    // Last resort: open Gmail's web compose so the user can still send.
    const gmailWeb = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(gmailWeb);
    } catch {
      Alert.alert(
        'No email app available',
        `Please email us directly at ${SUPPORT_EMAIL}.`,
      );
    }
  };

  return (
    <ScreenContainer
      scroll={false}
      padded={false}
      edges={['top']}
    >
      {/* Fixed header — stays pinned above the scroll */}
      <View style={styles.fixedHeader}>
        <View style={styles.headerTopRow}>
          {canGoBack ? (
            <IconButton
              onPress={() => navigation.goBack()}
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
            </IconButton>
          ) : (
            <ProfileAvatarButton />
          )}
        </View>
        <Text style={styles.pageTitle}>Support</Text>
        <Text style={styles.subtitle}>We're here to help. Reach out anytime.</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        {...hideOnScroll}
      >

        {/* FAQ Section */}
        <SectionHeader
          title="FREQUENTLY ASKED QUESTIONS"
          style={{ paddingTop: layout.sectionGap }}
        />
        <View style={styles.faqCard}>
          {FAQ_ITEMS.map((item, index) => (
            <React.Fragment key={index}>
              {index > 0 && <View style={styles.faqDivider} />}
              <FAQItem question={item.question} answer={item.answer} />
            </React.Fragment>
          ))}
        </View>

        {/* Get in Touch — the core SPT-13 feedback/contact block */}
        <SectionHeader title="GET IN TOUCH" style={{ paddingTop: layout.sectionGap }} />
        <SettingsGroup>
          <SettingsRow
            label="Request a Feature"
            onPress={() =>
              openFeedbackEmail(
                'TradePals — Feature Request',
                "Hi Rafael,\n\nI'd like to suggest the following feature for TradePals:\n\n",
              )
            }
          />
          <SettingsRow
            label="Report a Problem"
            onPress={() =>
              openFeedbackEmail(
                'TradePals — Bug Report',
                "Hi Rafael,\n\nI've run into an issue with TradePals:\n\nWhat happened:\n\nWhat I expected:\n\nSteps to reproduce:\n\n",
              )
            }
          />
          <SettingsRow
            label="Send Feedback"
            onPress={() =>
              openFeedbackEmail(
                'TradePals — Feedback',
                "Hi Rafael,\n\nI'd like to share some feedback about TradePals:\n\n",
              )
            }
            separator={false}
          />
        </SettingsGroup>
        <Text style={styles.footnote}>
          We read every message. You'll usually hear back within 24 hours.
        </Text>

        {/* About */}
        <SectionHeader title="ABOUT" style={{ paddingTop: layout.sectionGap }} />
        <SettingsGroup>
          <SettingsRow label="App Version" value="1.0.0" showChevron={false} separator={false} />
        </SettingsGroup>

      </ScrollView>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.md,
    // Tab bar is absolutely positioned at bottom: 0 (72px + safe area),
    // so the last row ("App Version") gets covered with the default xxxl (48) pad.
    paddingBottom: layout.tabBarHeight + spacing.xl,
    paddingHorizontal: layout.screenPadding,
  },
  fixedHeader: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },

  /* FAQ */
  faqCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    overflow: 'hidden',
  },
  faqItem: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQuestion: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  faqAnswer: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  faqDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.xl,
  },

  /* Empty state */
  emptyRow: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    minHeight: 52,
    justifyContent: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.text.tertiary,
  },

  /* Footnote */
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },

});
