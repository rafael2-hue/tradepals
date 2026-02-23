import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useGuest } from '../contexts/GuestContext';

export default function CustomerWelcomeScreen({ navigation }: { navigation: any }) {
  const { electrician, loading, error, loadElectricianBySlug } = useGuest();
  const [slug, setSlug] = useState('');

  const handleLookup = async () => {
    const trimmed = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!trimmed) return;
    const found = await loadElectricianBySlug(trimmed);
    if (found) {
      navigation.navigate('CustomerQuoteChoice');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Brand */}
        <View style={styles.header}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
          />
          <Text style={styles.brand}>QuotePilot</Text>
        </View>

        {/* Hero text */}
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>
            Get an instant quote{'\n'}for your electrical work
          </Text>
          <Text style={styles.heroSubtitle}>
            Enter the code your electrician shared with you to get started.
          </Text>
        </View>

        {/* Input area */}
        <View style={styles.inputSection}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="e.g. dave-sparks"
              placeholderTextColor={colors.text.tertiary}
              value={slug}
              onChangeText={setSlug}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleLookup}
            />
            <TouchableOpacity
              style={[styles.goButton, (!slug.trim() || loading) && styles.goButtonDisabled]}
              onPress={handleLookup}
              disabled={!slug.trim() || loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Ionicons name="arrow-forward" size={20} color={colors.white} />
              )}
            </TouchableOpacity>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.status.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </View>

        {/* How it works */}
        <View style={styles.steps}>
          <Text style={styles.stepsLabel}>HOW IT WORKS</Text>
          {[
            { num: '01', text: 'Show the AI your electrical work via camera' },
            { num: '02', text: 'Receive a detailed quote with pricing' },
            { num: '03', text: 'Pay a deposit to book the job' },
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Text style={styles.stepNum}>{step.num}</Text>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </View>

        {/* Electrician link */}
        <TouchableOpacity
          style={styles.electricianLink}
          onPress={() => navigation.navigate('ElectricianAuth')}
        >
          <Text style={styles.electricianLinkText}>
            Are you an electrician?{' '}
            <Text style={styles.electricianLinkBold}>Sign in here</Text>
          </Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  inner: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xxxl,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
  },
  brand: {
    ...typography.h2,
    color: colors.text.primary,
  },
  hero: {
    marginBottom: spacing.xxl,
  },
  heroTitle: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
  },
  inputSection: {
    marginBottom: spacing.xxxl,
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    height: layout.inputHeight,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
  },
  goButton: {
    width: layout.inputHeight,
    height: layout.inputHeight,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goButtonDisabled: {
    opacity: 0.3,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.statusBg.error,
    borderRadius: radii.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.status.error,
    flex: 1,
  },
  steps: {
    marginBottom: spacing.xxxl,
  },
  stepsLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.xl,
    gap: spacing.lg,
  },
  stepNum: {
    ...typography.h2,
    color: colors.text.tertiary,
  },
  stepText: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingTop: 2,
  },
  electricianLink: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  electricianLinkText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  electricianLinkBold: {
    color: colors.text.primary,
    fontFamily: 'Mulish_600SemiBold',
    textDecorationLine: 'underline',
  },
});
