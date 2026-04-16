import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Platform,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../contexts/AuthContext';
import { useGuest } from '../../contexts/GuestContext';

const ROLE_KEY = 'quotepilot_user_role';

export default function CustomerLoginScreen({ navigation }: { navigation: any }) {
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const { signInWithApple, signInWithOAuth } = useAuth();
  const { loadElectricianBySlug } = useGuest();

  const handleApple = async () => {
    await AsyncStorage.setItem(ROLE_KEY, 'electrician');
    setSocialLoading('apple');
    const { error } = await signInWithApple();
    setSocialLoading(null);
    if (error) Alert.alert('Sign In Failed', error);
  };

  const handleGoogle = async () => {
    await AsyncStorage.setItem(ROLE_KEY, 'electrician');
    setSocialLoading('google');
    const { error } = await signInWithOAuth('google');
    setSocialLoading(null);
    if (error) Alert.alert('Sign In Failed', error);
  };

  const handleGetQuote = async () => {
    const code = referralCode.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!code) {
      Alert.alert('Enter a code', 'Ask your electrician for their QuotePilot referral code.');
      return;
    }
    setLookingUp(true);
    const found = await loadElectricianBySlug(code);
    setLookingUp(false);
    if (found) {
      navigation.navigate('CustomerQuoteChoice');
    } else {
      Alert.alert('Not Found', `No electrician found with code "${code}". Check the code and try again.`);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
      <View style={styles.content}>
        {/* Logo */}
        <Image
          source={require('../../../assets/icon.png')}
          style={styles.logo}
        />

        <Text style={styles.title}>Welcome to QuotePilot</Text>
        <Text style={styles.subtitle}>Sign in to manage your quotes, invoices, and jobs</Text>

        {/* Referral code input */}
        <View style={styles.codeCard}>
          <Text style={styles.codeLabel}>Got a quote code?</Text>
          <View style={styles.codeRow}>
            <TextInput
              style={styles.codeInput}
              placeholder="e.g. dave-sparks"
              placeholderTextColor={colors.text.tertiary}
              value={referralCode}
              onChangeText={setReferralCode}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleGetQuote}
            />
            <TouchableOpacity
              style={[styles.codeButton, (!referralCode.trim() || lookingUp) && styles.codeButtonDisabled]}
              onPress={handleGetQuote}
              disabled={!referralCode.trim() || lookingUp}
              activeOpacity={0.7}
            >
              {lookingUp ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.white} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Divider */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or sign in</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Social login buttons */}
        <View style={styles.socialButtons}>
          {Platform.OS === 'ios' && (
            <TouchableOpacity style={styles.socialButton} onPress={handleApple} activeOpacity={0.6} disabled={!!socialLoading}>
              {socialLoading === 'apple' ? (
                <ActivityIndicator size="small" color={colors.text.primary} />
              ) : (
                <>
                  <Ionicons name="logo-apple" size={20} color={colors.text.primary} />
                  <Text style={styles.socialButtonText}>Continue with Apple</Text>
                </>
              )}
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.socialButton} onPress={handleGoogle} activeOpacity={0.6} disabled={!!socialLoading}>
            {socialLoading === 'google' ? (
              <ActivityIndicator size="small" color={colors.text.primary} />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color={colors.text.primary} />
                <Text style={styles.socialButtonText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Email fallback */}
        <TouchableOpacity
          style={styles.emailLink}
          onPress={() => navigation.push('CustomerEmailLogin', { role: 'electrician' })}
          activeOpacity={0.6}
        >
          <Text style={styles.emailLinkText}>
            Or sign in with <Text style={styles.emailLinkBold}>email</Text>
          </Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  content: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xxxl,
    lineHeight: 20,
  },

  // Referral code
  codeCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  codeLabel: {
    ...typography.labelSm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  codeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  codeInput: {
    flex: 1,
    height: layout.inputHeight,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
  },
  codeButton: {
    width: layout.inputHeight,
    height: layout.inputHeight,
    borderRadius: radii.md,
    backgroundColor: colors.payment,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeButtonDisabled: {
    opacity: 0.3,
  },

  // Divider
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.default,
  },
  dividerText: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: spacing.lg,
  },

  // Social buttons
  socialButtons: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    paddingVertical: spacing.md + 2,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  socialButtonText: {
    ...typography.label,
    color: colors.text.primary,
  },
  emailLink: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  emailLinkText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  emailLinkBold: {
    color: colors.payment,
    fontWeight: '600',
  },
});
