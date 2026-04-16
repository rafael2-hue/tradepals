import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';

export default function EditDetailsScreen({ navigation }: { navigation: any }) {
  const { electrician, user, refreshProfile } = useAuth();

  const [businessName, setBusinessName] = useState(electrician?.business_name ?? '');
  const [contactName, setContactName] = useState(electrician?.contact_name ?? '');
  const [phone, setPhone] = useState(electrician?.phone ?? '');
  const [email, setEmail] = useState(electrician?.email ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user?.id) return;
    if (!businessName.trim() || !contactName.trim()) {
      Alert.alert('Missing Fields', 'Business name and contact name are required.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('electricians')
        .update({
          business_name: businessName.trim(),
          contact_name: contactName.trim(),
          phone: phone.trim() || null,
          email: email.trim(),
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      Alert.alert('Saved', 'Your details have been updated.');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save. Please try again.');
    }
    setSaving(false);
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Your Details" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <View style={styles.formCard}>
            <Text style={styles.fieldLabel}>BUSINESS NAME</Text>
            <TextInput
              style={styles.input}
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="e.g. Xtreme Repairs"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>YOUR NAME</Text>
            <TextInput
              style={styles.input}
              value={contactName}
              onChangeText={setContactName}
              placeholder="e.g. John Smith"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="e.g. john@example.com"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>PHONE</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 07700 900123"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="phone-pad"
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title={saving ? 'Saving...' : 'Save Changes'}
            variant="payment"
            size="lg"
            fullWidth
            onPress={handleSave}
            loading={saving}
          />
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  formCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    ...shadows.sm,
  },
  fieldLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    ...typography.body,
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    height: layout.inputHeight,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
  },
});
