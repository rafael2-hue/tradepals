import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { AppTextInput, IconButton } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';

const ROLE_KEY = 'quotepilot_user_role';
const PRIVACY_URL = 'https://TradePals.co/privacy';
const TERMS_URL = 'https://TradePals.co/terms';

export default function CustomerEmailLoginScreen({ route, navigation }: { route: any; navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const role = route.params?.role || 'customer';
  const { signIn, signInWithApple, signInWithOAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    await AsyncStorage.setItem(ROLE_KEY, role);
    const { error } = await signIn(email.trim().toLowerCase(), password);
    setLoading(false);
    if (error) {
      Alert.alert('Sign In Failed', error);
    }
  };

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

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.backButtonWrap}>
        <IconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
        </IconButton>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to your account</Text>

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

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or sign in with email</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Email + password form */}
          <View style={styles.form}>
            <AppTextInput
              placeholder="Email address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <AppTextInput
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <TouchableOpacity
              style={[styles.signInButton, loading && styles.signInButtonDisabled]}
              onPress={handleSignIn}
              activeOpacity={0.7}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.signInButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            {/* SPT-61 — recovery route for email/password users */}
            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              activeOpacity={0.6}
              style={styles.forgotButton}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            {/* SPT-62 — privacy policy + terms text sits below the forgot link */}
            <Text style={styles.legalText}>
              By continuing, you agree to TradePals's{' '}
              <Text style={styles.legalLink} onPress={() => Linking.openURL(TERMS_URL)}>
                Terms of Use
              </Text>
              {' '}and{' '}
              <Text style={styles.legalLink} onPress={() => Linking.openURL(PRIVACY_URL)}>
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  backButtonWrap: {
    marginLeft: layout.screenPadding,
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    zIndex: 10,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xxl,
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
    height: layout.buttonHeight,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  socialButtonText: {
    ...typography.label,
    color: colors.text.primary,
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

  // Form
  form: {
    gap: spacing.md,
  },
  signInButton: {
    backgroundColor: colors.payment,
    borderRadius: radii.lg,
    height: layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    ...shadows.sm,
  },
  signInButtonDisabled: {
    opacity: 0.6,
  },
  signInButtonText: {
    ...typography.button,
    color: colors.white,
  },

  // SPT-61 — Forgot Password link
  forgotButton: {
    alignSelf: 'center',
    paddingVertical: spacing.md,
  },
  forgotText: {
    ...typography.label,
    color: colors.text.secondary,
    fontSize: 14,
  },

  // SPT-62 — Privacy/Terms
  legalText: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: spacing.sm,
  },
  legalLink: {
    color: colors.text.secondary,
    ...typography.captionBold,
  },
});
