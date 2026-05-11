// SPT-187 — edit customer details on an existing job. Lets the user
// fix a typo'd email/phone/name without rebuilding the whole job.
//
// Persists to two places:
//   * jobs.customer_email / customer_phone (top-level columns the
//     send-invoice / push-to-freeagent edge fns read)
//   * jobs.quote.customer_name / customer_email / customer_phone
//     (JSONB blob that JobDetail's hero card + invoice PDFs read)
//
// Both kept in sync so a fix lands everywhere.

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Button } from '../components/ui';
import { supabase } from '../lib/supabase';
import { emailValidationError, phoneValidationError } from '../lib/validators';
import { useKeyboard } from '../hooks/useKeyboardVisible';

export default function EditCustomerScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const job = route.params?.job;
  const onSaved: ((updated: { name: string; email: string; phone: string }) => void) | undefined =
    route.params?.onSaved;

  const initial = job?.quote ?? {};
  const [name, setName] = useState<string>(initial.customer_name ?? '');
  const [email, setEmail] = useState<string>(
    initial.customer_email ?? job?.customerEmail ?? '',
  );
  const [phone, setPhone] = useState<string>(
    initial.customer_phone ?? job?.customerPhone ?? '',
  );
  const [saving, setSaving] = useState(false);

  const emailErr = emailValidationError(email);
  const phoneErr = phoneValidationError(phone);
  const nameErr = name.trim().length === 0 ? 'Name is required.' : null;
  const canSave = !nameErr && !emailErr && !phoneErr && !saving;

  const { visible: keyboardVisible, height: keyboardHeight, meta } = useKeyboard();
  const padBottom = React.useRef(new Animated.Value(34)).current;
  useEffect(() => {
    Animated.timing(padBottom, {
      toValue: keyboardVisible ? keyboardHeight + spacing.sm : 34,
      duration: meta.duration,
      useNativeDriver: false,
    }).start();
  }, [keyboardVisible, keyboardHeight, meta.duration, padBottom]);

  const handleSave = useCallback(async () => {
    if (!canSave || !job?.id) return;
    setSaving(true);
    try {
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      const trimmedPhone = phone.trim();
      const nextQuote = {
        ...(job.quote ?? {}),
        customer_name: trimmedName,
        customer_email: trimmedEmail || null,
        customer_phone: trimmedPhone || null,
      };
      const { error } = await supabase
        .from('jobs')
        .update({
          quote: nextQuote,
          customer_email: trimmedEmail || null,
          customer_phone: trimmedPhone || null,
        })
        .eq('id', job.id);
      if (error) {
        console.error('[EditCustomer] update failed:', error.message);
        setSaving(false);
        return;
      }
      onSaved?.({ name: trimmedName, email: trimmedEmail, phone: trimmedPhone });
      navigation.goBack();
    } catch (err: any) {
      console.error('[EditCustomer] save threw:', err);
      setSaving(false);
    }
  }, [canSave, job, name, email, phone, onSaved, navigation]);

  return (
    <View style={styles.root}>
      {/* SPT-206 — sheet-style header (matches LinkJobPicker): small
          title on the left, round X close on the right. No back-arrow
          since this is presented as a pageSheet. */}
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Edit customer</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Text style={styles.label}>NAME</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Customer name"
              placeholderTextColor={colors.text.tertiary}
            />
            {nameErr ? <Text style={styles.fieldError}>{nameErr}</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="customer@example.com"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {emailErr ? <Text style={styles.fieldError}>{emailErr}</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>PHONE</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+44 7700 900000"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="phone-pad"
            />
            {phoneErr ? <Text style={styles.fieldError}>{phoneErr}</Text> : null}
          </View>
        </ScrollView>

        <Animated.View style={[styles.footer, { paddingBottom: padBottom }]}>
          <Button
            variant="payment"
            fullWidth
            onPress={handleSave}
            disabled={!canSave}
            loading={saving}
          >
            Save
          </Button>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (colors: any) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bg.card,
    },
    flex: { flex: 1 },
    // SPT-206 — sheet-style header. Mirrors LinkJobPickerScreen.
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
    scrollContent: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xxl,
    },
    label: {
      ...typography.overline,
      color: colors.text.tertiary,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
    },
    card: {
      backgroundColor: colors.bg.card,
      borderWidth: 1,
      borderColor: colors.border.light,
      borderRadius: radii.lg,
      ...shadows.sm,
      marginBottom: spacing.md,
    },
    input: {
      ...typography.body,
      color: colors.text.primary,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      minHeight: 44,
    },
    fieldError: {
      ...typography.caption,
      color: colors.status.error,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    footer: {
      backgroundColor: colors.bg.screen,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
    },
  });
