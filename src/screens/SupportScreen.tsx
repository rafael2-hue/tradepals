import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Linking,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';
import {
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  SettingsGroup,
  SettingsRow,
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
      'You send an invoice to the customer after the job. They pay through the app using Apple Pay, Google Pay, or card. QuotePilot takes a small commission from the payment.',
  },
];

function FAQItem({ question, answer }: { question: string; answer: string }) {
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

export default function SupportScreen({ navigation }: { navigation: any }) {
  const { electrician } = useAuth();
  const phone = electrician?.phone;
  const email = electrician?.email;

  return (
    <ScreenContainer
      scroll={false}
      padded={false}
      edges={['top']}
    >
      <ScreenHeader title="Support" onBack={() => navigation.goBack()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.subtitle}>We're here to help. Reach out anytime.</Text>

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

        {/* Contact Section */}
        <SectionHeader title="CONTACT" style={{ paddingTop: layout.sectionGap }} />
        <SettingsGroup>
          {phone ? (
            <SettingsRow
              label="Phone"
              value={phone}
              onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
              separator={!!email}
            />
          ) : null}
          {email ? (
            <SettingsRow
              label="Email"
              value={email}
              onPress={() => Linking.openURL(`mailto:${email}`)}
              separator={false}
            />
          ) : null}
          {!phone && !email && (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>No contact details set</Text>
            </View>
          )}
        </SettingsGroup>

        {/* Help Section */}
        <SectionHeader title="HELP" style={{ paddingTop: layout.sectionGap }} />
        <SettingsGroup>
          <SettingsRow
            label="App Version"
            value="1.0.0"
            showChevron={false}
          />
          <SettingsRow
            label="Report an Issue"
            onPress={() => Linking.openURL('mailto:support@quotepilot.com?subject=App%20Issue')}
            separator={false}
          />
        </SettingsGroup>
        <Text style={styles.footnote}>
          Need help? Email us and we'll get back to you within 24 hours.
        </Text>

      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    paddingHorizontal: layout.screenPadding,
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
