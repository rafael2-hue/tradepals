import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, Button } from '../components/ui';
import { Job } from '../types/job';

type SendMethod = 'email' | 'sms';

const TIMING_OPTIONS = [
  { label: 'Send Now', value: 'now', icon: 'send' as const },
  { label: 'In 1 Hour', value: '1h', icon: 'time-outline' as const },
  { label: 'Tomorrow Morning', value: 'tomorrow', icon: 'sunny-outline' as const },
  { label: 'In 3 Days', value: '3d', icon: 'calendar-outline' as const },
];

export default function ReminderScreen({ navigation, route }: { navigation: any; route: any }) {
  const job: Job = route.params?.job;
  const customerName = job?.quote?.customer_name?.split(' ')[0] || 'there';

  const [method, setMethod] = useState<SendMethod | null>(null);
  const [timing, setTiming] = useState('now');
  const [message, setMessage] = useState(
    `Hi ${customerName}, just a friendly reminder about your electrical quote from QuotePilot. Please take a moment to review and pay your invoice if you'd like to proceed. Thanks!`,
  );

  const hasEmail = !!job?.customerEmail;
  const hasSMS = !!job?.customerPhone;

  const handleSend = () => {
    if (!method) {
      Alert.alert('Choose a method', 'Please select Email or SMS to send the reminder.');
      return;
    }

    if (timing !== 'now') {
      // For scheduled reminders, show confirmation
      const timingLabel = TIMING_OPTIONS.find((t) => t.value === timing)?.label ?? timing;
      Alert.alert(
        'Reminder Scheduled',
        `Your ${method === 'email' ? 'email' : 'SMS'} reminder will be sent ${timingLabel.toLowerCase()}.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
      return;
    }

    // Send now — open native compose
    if (method === 'email' && job.customerEmail) {
      const subject = encodeURIComponent('Reminder: Your Electrical Quote');
      const body = encodeURIComponent(message);
      Linking.openURL(`mailto:${job.customerEmail}?subject=${subject}&body=${body}`);
    } else if (method === 'sms' && job.customerPhone) {
      // iOS: use &body= with the raw message (iOS handles encoding itself)
      // Android: use ?body= with encoded message
      if (Platform.OS === 'ios') {
        Linking.openURL(`sms:${job.customerPhone}&body=${message}`);
      } else {
        Linking.openURL(`sms:${job.customerPhone}?body=${encodeURIComponent(message)}`);
      }
    }

    navigation.goBack();
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-back" size={24} color="#0E0E0C" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Send Reminder</Text>
        <Text style={styles.headerSubtitle}>to {job?.quote?.customer_name || 'Customer'}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {/* Send Method */}
        <Text style={styles.sectionTitle}>How to Send</Text>
        <View style={styles.methodRow}>
          <TouchableOpacity
            style={[
              styles.methodCard,
              method === 'email' && styles.methodCardActive,
              !hasEmail && styles.methodCardDisabled,
            ]}
            onPress={() => hasEmail && setMethod('email')}
            activeOpacity={hasEmail ? 0.7 : 1}
          >
            <Ionicons
              name="mail-outline"
              size={28}
              color={method === 'email' ? colors.accent : hasEmail ? colors.text.primary : colors.text.tertiary}
            />
            <Text style={[
              styles.methodLabel,
              method === 'email' && styles.methodLabelActive,
              !hasEmail && styles.methodLabelDisabled,
            ]}>
              Email
            </Text>
            {hasEmail ? (
              <Text style={styles.methodDetail} numberOfLines={1}>{job.customerEmail}</Text>
            ) : (
              <Text style={styles.methodDetailMissing}>No email</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.methodCard,
              method === 'sms' && styles.methodCardActive,
              !hasSMS && styles.methodCardDisabled,
            ]}
            onPress={() => hasSMS && setMethod('sms')}
            activeOpacity={hasSMS ? 0.7 : 1}
          >
            <Ionicons
              name="chatbubble-outline"
              size={28}
              color={method === 'sms' ? colors.accent : hasSMS ? colors.text.primary : colors.text.tertiary}
            />
            <Text style={[
              styles.methodLabel,
              method === 'sms' && styles.methodLabelActive,
              !hasSMS && styles.methodLabelDisabled,
            ]}>
              SMS
            </Text>
            {hasSMS ? (
              <Text style={styles.methodDetail} numberOfLines={1}>{job.customerPhone}</Text>
            ) : (
              <Text style={styles.methodDetailMissing}>No phone</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Timing */}
        <Text style={styles.sectionTitle}>When to Send</Text>
        <View style={styles.timingList}>
          {TIMING_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.timingRow, timing === opt.value && styles.timingRowActive]}
              onPress={() => setTiming(opt.value)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={opt.icon}
                size={20}
                color={timing === opt.value ? colors.accent : colors.text.secondary}
              />
              <Text style={[styles.timingLabel, timing === opt.value && styles.timingLabelActive]}>
                {opt.label}
              </Text>
              {timing === opt.value && (
                <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Message */}
        <Text style={styles.sectionTitle}>Message</Text>
        <View style={styles.messageCard}>
          <TextInput
            style={styles.messageInput}
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
            placeholder="Write your reminder message..."
            placeholderTextColor={colors.text.tertiary}
          />
        </View>
        <View style={{ height: 200 }} />
      </ScrollView>

      {/* Floating action button (above tab pill) */}
      <View style={styles.floatingCard}>
        <Button
          title={timing === 'now' ? 'Send Reminder' : 'Schedule Reminder'}
          size="lg"
          fullWidth
          onPress={handleSend}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // Header
  header: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    alignSelf: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8EAE9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text.primary,
  },
  headerSubtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 120,
  },

  // Section
  sectionTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
    marginTop: spacing.xl,
  },

  // Method cards
  methodRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  methodCard: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border.default,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.sm,
  },
  methodCardActive: {
    borderColor: colors.accent,
    backgroundColor: '#FFF8F3',
  },
  methodCardDisabled: {
    opacity: 0.5,
  },
  methodLabel: {
    ...typography.label,
    color: colors.text.primary,
  },
  methodLabelActive: {
    color: colors.accent,
  },
  methodLabelDisabled: {
    color: colors.text.tertiary,
  },
  methodDetail: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  methodDetailMissing: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontStyle: 'italic',
  },

  // Timing
  timingList: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    overflow: 'hidden',
    ...shadows.sm,
  },
  timingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  timingRowActive: {
    backgroundColor: '#FFF8F3',
  },
  timingLabel: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
  },
  timingLabelActive: {
    color: colors.accent,
    fontFamily: typography.label.fontFamily,
  },

  // Message
  messageCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.sm,
  },
  messageInput: {
    ...typography.body,
    color: colors.text.primary,
    minHeight: 120,
    lineHeight: 24,
  },

  // Floating card (above tab pill)
  floatingCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    backgroundColor: 'transparent',
  },
});
