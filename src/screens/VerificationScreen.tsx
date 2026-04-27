import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';

type StepStatus = 'complete' | 'current' | 'upcoming';

function Step({
  label,
  description,
  status,
  last,
}: {
  label: string;
  description?: string;
  status: StepStatus;
  last?: boolean;
}) {
  return (
    <View style={[stepStyles.row, !last && stepStyles.rowBorder]}>
      <View style={[
        stepStyles.dot,
        status === 'complete' && stepStyles.dotComplete,
        status === 'current' && stepStyles.dotCurrent,
      ]}>
        {status === 'complete' && (
          <Ionicons name="checkmark" size={14} color={colors.white} />
        )}
      </View>
      <View style={stepStyles.content}>
        <Text style={[
          stepStyles.label,
          status === 'complete' && stepStyles.labelComplete,
        ]}>
          {label}
        </Text>
        {description && (
          <Text style={stepStyles.description}>{description}</Text>
        )}
      </View>
    </View>
  );
}

const stepStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotComplete: {
    backgroundColor: colors.status.success,
  },
  dotCurrent: {
    backgroundColor: colors.payment,
  },
  content: {
    flex: 1,
  },
  label: {
    ...typography.label,
    color: colors.text.primary,
  },
  labelComplete: {
    color: colors.text.secondary,
  },
  description: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
});

export default function VerificationScreen({ navigation }: { navigation: any }) {
  const { user, electrician, refreshProfile } = useAuth();

  const [verificationCode, setVerificationCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [serverCode, setServerCode] = useState('');

  // Check what's already done
  const emailVerified = !!user?.email_confirmed_at;
  const phoneAdded = !!(electrician?.phone && electrician.phone.trim().length > 0);
  const detailsComplete = !!(
    electrician?.business_name?.trim() &&
    electrician?.contact_name?.trim() &&
    electrician?.email?.trim()
  );
  const isVerified = electrician?.verification_status === 'verified';

  // All prereqs met — ready for final verification step
  const readyForCode = emailVerified && phoneAdded && detailsComplete && !isVerified;

  const handleSendCode = async () => {
    if (!user?.email) return;
    setSending(true);

    // Generate a 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setServerCode(code);

    try {
      const { error } = await supabase.functions.invoke('send-verification-email', {
        body: { email: user.email, code },
      });

      if (error) {
        // Edge function failed — show code as fallback for testing
        Alert.alert(
          'Code Sent',
          `We couldn't send the email automatically. Your code is: ${code}`,
        );
      } else {
        Alert.alert('Code Sent', `A verification code has been sent to ${user.email}`);
      }

      setCodeSent(true);
    } catch {
      // Network error — show code as fallback
      Alert.alert(
        'Code Sent',
        `We couldn't send the email automatically. Your code is: ${code}`,
      );
      setCodeSent(true);
    }
    setSending(false);
  };

  const handleVerify = async () => {
    if (verificationCode !== serverCode) {
      Alert.alert('Incorrect Code', 'The code you entered doesn\'t match. Please try again.');
      return;
    }

    setVerifying(true);
    try {
      const { error } = await supabase
        .from('electricians')
        .update({ verification_status: 'verified' })
        .eq('id', user?.id);

      if (error) throw error;

      await refreshProfile();
      Alert.alert('Verified!', 'Your account has been verified successfully.');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Verification failed. Please try again.');
    }
    setVerifying(false);
  };

  return (
    <ScreenContainer scroll padded keyboardAvoiding edges={['top']}>
      <ScreenHeader title="Verification" onBack={() => navigation.goBack()} />

      <View style={styles.heroCard}>
        <View style={[
          styles.heroIcon,
          isVerified && { backgroundColor: colors.statusBg.success },
        ]}>
          <Ionicons
            name={isVerified ? 'shield-checkmark' : 'shield-outline'}
            size={32}
            color={isVerified ? colors.status.success : colors.text.tertiary}
          />
        </View>
        <Text style={styles.heroTitle}>
          {isVerified ? 'Account Verified' : 'Verify Your Account'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {isVerified
            ? 'Your identity has been confirmed. Customers can see your verified badge.'
            : 'Complete the steps below to verify your identity and build trust with customers.'}
        </Text>
      </View>

      {/* Steps checklist */}
      <View style={styles.stepsCard}>
        <Step
          label="Register"
          description="Create your account"
          status="complete"
        />
        <Step
          label="Verify email address"
          description={emailVerified ? 'Confirmed' : 'Check your inbox for the confirmation link'}
          status={emailVerified ? 'complete' : 'current'}
        />
        <Step
          label="Add phone number"
          description={phoneAdded ? electrician?.phone ?? '' : 'Go to Settings → Your Details'}
          status={phoneAdded ? 'complete' : emailVerified ? 'current' : 'upcoming'}
        />
        <Step
          label="Complete business details"
          description={detailsComplete ? 'Business name and contact info set' : 'Go to Settings → Your Details'}
          status={detailsComplete ? 'complete' : phoneAdded ? 'current' : 'upcoming'}
        />
        <Step
          label="Enter verification code"
          description={isVerified ? 'Verified' : 'We\'ll send a code to your email'}
          status={isVerified ? 'complete' : readyForCode ? 'current' : 'upcoming'}
          last
        />
      </View>

      {/* Verification code entry — only shown when all prereqs are met */}
      {readyForCode && (
        <View style={styles.codeCard}>
          {!codeSent ? (
            <Button
              title={sending ? 'Sending...' : 'Send Verification Code'}
              variant="payment"
              size="lg"
              fullWidth
              onPress={handleSendCode}
              loading={sending}
            />
          ) : (
            <>
              <Text style={styles.codeLabel}>
                Enter the 6-digit code sent to {user?.email}
              </Text>
              <TextInput
                style={styles.codeInput}
                value={verificationCode}
                onChangeText={setVerificationCode}
                placeholder="000000"
                placeholderTextColor={colors.text.tertiary}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
              <Button
                title={verifying ? 'Verifying...' : 'Verify'}
                variant="payment"
                size="lg"
                fullWidth
                onPress={handleVerify}
                loading={verifying}
                disabled={verificationCode.length !== 6}
              />
            </>
          )}
        </View>
      )}

      {/* Not ready — show what's missing */}
      {!readyForCode && !isVerified && (
        <TouchableOpacity
          style={styles.actionRow}
          onPress={() => {
            if (!emailVerified) {
              Alert.alert('Check Your Email', 'Please confirm your email address using the link we sent when you signed up.');
            } else if (!phoneAdded || !detailsComplete) {
              navigation.navigate('EditDetails');
            }
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.actionText}>
            {!emailVerified
              ? 'Resend confirmation email'
              : 'Complete your details to continue'}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.payment} />
        </TouchableOpacity>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    marginBottom: spacing.lg,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  heroTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  stepsCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },

  codeCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  codeLabel: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  codeInput: {
    fontSize: 36,
    fontFamily: 'Inter_500Medium',
    color: colors.text.primary,
    textAlign: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingVertical: spacing.lg,
    marginBottom: spacing.lg,
    letterSpacing: 8,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  actionText: {
    ...typography.label,
    color: colors.payment,
  },
});
