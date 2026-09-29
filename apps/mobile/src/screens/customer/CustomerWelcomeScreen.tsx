import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Dimensions,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useGuest } from '../../contexts/GuestContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function CustomerWelcomeScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Navy hero - top 40% */}
        <View style={styles.hero}>
          <Image
            source={require('../../../assets/icon.png')}
            style={styles.logo}
          />
          <Text style={styles.heroTitle}>
            Get an instant{'\n'}quote
          </Text>
          <Text style={styles.heroSubtitle}>
            Enter your electrician's code to get started with an AI-powered quote
          </Text>
        </View>

        {/* Input at navy/white boundary */}
        <View style={styles.inputWrapper}>
          <View style={styles.inputCard}>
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
               accessibilityRole="button">
                {loading ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={colors.white} />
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
        </View>

        {/* My Quotes inbox */}
        <TouchableOpacity
          style={styles.inboxLink}
          onPress={() => navigation.navigate('CustomerInbox')}
         accessibilityRole="button">
          <Ionicons name="receipt-outline" size={16} color={colors.accent} />
          <Text style={styles.inboxLinkText}>My Quotes & Invoices</Text>
        </TouchableOpacity>

        {/* Electrician link */}
        <TouchableOpacity
          style={styles.electricianLink}
          onPress={() => navigation.navigate('ElectricianAuth')}
         accessibilityRole="button">
          <Text style={styles.electricianLinkText}>
            Are you an electrician?{' '}
            <Text style={styles.electricianLinkBold}>Sign in here</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.bg.screen,
  },
  hero: {
    backgroundColor: colors.bg.screen,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    alignItems: 'center',
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    marginBottom: spacing.xl,
  },
  heroTitle: {
    ...typography.display,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },

  // Input section
  inputWrapper: {
    backgroundColor: colors.bg.screen,
    paddingTop: spacing.lg,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xl,
  },
  inputCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.sm,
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
    backgroundColor: colors.payment,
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

  // Electrician link
  inboxLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    backgroundColor: colors.bg.screen,
  },
  inboxLinkText: {
    ...typography.label,
    color: colors.payment,
    fontSize: 14,
  },
  electricianLink: {
    backgroundColor: colors.bg.screen,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  electricianLinkText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  electricianLinkBold: {
    color: colors.text.link,
    ...typography.label,
    fontSize: 14,
  },
});
