/**
 * SPT-79 — Bank details + Connect onboarding.
 *
 * Single-screen ANZ-style form that captures everything the server needs to
 * create a Stripe Custom Connect account for the electrician:
 * representative details, UK address, DOB, sort code, account number.
 *
 * On submit we call the `create-connect-account` edge function. On success
 * we refresh the auth context so gating logic elsewhere in the app can read
 * `stripe_charges_enabled` / `stripe_payouts_enabled` immediately.
 */

import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing } from '../constants/spacing';
import { radii } from '../constants/radii';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { submitConnectOnboarding } from '../lib/connect';

type Props = { navigation: any };

export default function BankDetailsScreen({ navigation }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { electrician, user, refreshProfile } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight, meta: keyboardMeta } = useKeyboard();

  // Animate the footer's bottom offset + home-indicator padding in sync with
  // the keyboard's own slide. Local to this screen so we don't affect other
  // layouts (process-wide LayoutAnimation collides with nav transitions).
  const bottomAnim = useRef(new Animated.Value(0)).current;
  const padBottomAnim = useRef(new Animated.Value(34)).current;
  useEffect(() => {
    const easing = keyboardMeta.easing === 'easeIn'
      ? Easing.in(Easing.ease)
      : keyboardMeta.easing === 'easeOut'
        ? Easing.out(Easing.ease)
        : Easing.inOut(Easing.ease);
    Animated.parallel([
      Animated.timing(bottomAnim, {
        toValue: keyboardUp ? keyboardHeight : 0,
        duration: keyboardMeta.duration,
        easing,
        useNativeDriver: false,
      }),
      Animated.timing(padBottomAnim, {
        toValue: keyboardUp ? spacing.sm : 34,
        duration: keyboardMeta.duration,
        easing,
        useNativeDriver: false,
      }),
    ]).start();
  }, [keyboardUp, keyboardHeight, keyboardMeta.duration, keyboardMeta.easing, bottomAnim, padBottomAnim]);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState(electrician?.contact_name?.split(' ')?.slice(1).join(' ') ?? '');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [phone, setPhone] = useState(electrician?.phone ?? '');
  const [sortCode, setSortCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState(electrician?.business_name ?? electrician?.contact_name ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user?.id || !electrician) return;

    // Basic client-side validation — the server revalidates everything.
    const day = parseInt(dobDay, 10);
    const month = parseInt(dobMonth, 10);
    const year = parseInt(dobYear, 10);
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Missing', 'Please enter your first and last name.');
      return;
    }
    if (!day || !month || !year || year < 1900 || year > new Date().getFullYear() - 16) {
      Alert.alert('Date of birth', 'Please enter a valid date of birth. You must be over 16.');
      return;
    }
    if (!line1.trim() || !city.trim() || !postcode.trim()) {
      Alert.alert('Address', 'Please enter your full address.');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Phone', 'Please enter a contact phone number.');
      return;
    }
    const sort = sortCode.replace(/\D/g, '');
    const acct = accountNumber.replace(/\D/g, '');
    if (sort.length !== 6) {
      Alert.alert('Sort code', 'Enter a 6-digit sort code.');
      return;
    }
    if (acct.length !== 8) {
      Alert.alert('Account number', 'Enter an 8-digit account number.');
      return;
    }
    if (!accountHolderName.trim()) {
      Alert.alert('Account holder', 'Please enter the bank account holder name.');
      return;
    }

    setSubmitting(true);
    const result = await submitConnectOnboarding({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dob: { day, month, year },
      address: {
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        city: city.trim(),
        postalCode: postcode.trim().toUpperCase(),
      },
      phone: phone.trim(),
      email: electrician.email,
      sortCode: sort,
      accountNumber: acct,
      accountHolderName: accountHolderName.trim(),
    });
    setSubmitting(false);

    if (!result.ok) {
      Alert.alert('Couldn\u2019t save bank details', result.error);
      return;
    }

    await refreshProfile();

    if (result.chargesEnabled && result.payoutsEnabled) {
      Alert.alert(
        'You\u2019re all set',
        `Your bank ending \u2022\u2022${result.bankLast4} is linked. You can now accept customer payments.`,
        [{ text: 'Done', onPress: () => navigation.goBack() }],
      );
    } else {
      Alert.alert(
        'Details saved',
        `Your bank ending \u2022\u2022${result.bankLast4} was saved. Stripe needs a short moment to verify before you can accept payments \u2014 we\u2019ll notify you when it\u2019s ready.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    }
  };

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Bank details" onBack={() => navigation.goBack()} />
      <View style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.lead}>
            Where should we send your money when a customer pays their invoice? TradePals holds the funds and pays you the net after TradePals fees.
          </Text>

          <Section title="Your details">
            <Row>
              <Field label="First name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
              <Field label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
            </Row>
            <Row>
              <Field label="Day" value={dobDay} onChangeText={setDobDay} keyboardType="number-pad" maxLength={2} flex={1} />
              <Field label="Month" value={dobMonth} onChangeText={setDobMonth} keyboardType="number-pad" maxLength={2} flex={1} />
              <Field label="Year" value={dobYear} onChangeText={setDobYear} keyboardType="number-pad" maxLength={4} flex={1.3} />
            </Row>
            <Field
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              hint="UK mobile, e.g. 07752 156492"
            />
          </Section>

          <Section title="Address">
            <Field label="Address line 1" value={line1} onChangeText={setLine1} autoCapitalize="words" />
            <Field label="Address line 2 (optional)" value={line2} onChangeText={setLine2} autoCapitalize="words" />
            <Row>
              <Field label="Town / City" value={city} onChangeText={setCity} autoCapitalize="words" flex={2} />
              <Field label="Postcode" value={postcode} onChangeText={setPostcode} autoCapitalize="characters" flex={1.2} />
            </Row>
          </Section>

          <Section title="Bank account">
            <Field label="Account holder name" value={accountHolderName} onChangeText={setAccountHolderName} autoCapitalize="words" />
            <Row>
              <Field label="Sort code" value={sortCode} onChangeText={setSortCode} keyboardType="number-pad" maxLength={8} flex={1} />
              <Field label="Account number" value={accountNumber} onChangeText={setAccountNumber} keyboardType="number-pad" maxLength={8} flex={1.3} />
            </Row>
          </Section>

          <Text style={styles.fineprint}>
            By continuing you agree to the{' '}
            <Text style={styles.link}>Stripe Connected Account Agreement</Text>. Your bank details are sent directly to Stripe and encrypted in transit; TradePals never stores your full account number.
          </Text>
        </ScrollView>

        <Animated.View
          style={[
            styles.footer,
            { bottom: bottomAnim, paddingBottom: padBottomAnim },
          ]}
        >
          <Button
            title={submitting ? '' : electrician?.stripe_account_id ? 'Update bank details' : 'Save and finish'}
            size="lg"
            variant="payment"
            fullWidth
            onPress={handleSubmit}
            disabled={submitting}
          />
          {submitting && <ActivityIndicator style={styles.spinner} color="#fff" />}
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return <View style={styles.row}>{children}</View>;
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: any;
  autoCapitalize?: any;
  maxLength?: number;
  flex?: number;
  hint?: string;
};
function Field({ label, value, onChangeText, keyboardType, autoCapitalize, maxLength, flex, hint }: FieldProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.field, flex != null && { flex }]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize ?? 'none'}
        maxLength={maxLength}
        style={styles.input}
        placeholderTextColor={colors.text.tertiary}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 160,
  },
  lead: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  field: {
    flex: 1,
    marginBottom: spacing.md,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  input: {
    ...typography.body,
    color: colors.text.primary,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  fieldHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
  fineprint: {
    ...typography.caption,
    color: colors.text.tertiary,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  link: {
    color: colors.payment,
    textDecorationLine: 'underline',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  spinner: {
    position: 'absolute',
    alignSelf: 'center',
    top: spacing.md + 18,
  },
});
