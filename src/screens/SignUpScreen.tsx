import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';

export default function SignUpScreen({ onSwitchToLogin, onBack }: { onSwitchToLogin: () => void; onBack?: () => void }) {
  const { signUp, signInWithApple, signInWithOAuth } = useAuth();
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [showEmailForm, setShowEmailForm] = useState(false);

  const handleSignUp = async () => {
    if (!businessName.trim() || !contactName.trim() || !email.trim() || !password) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const { error } = await signUp(
      email.trim().toLowerCase(),
      password,
      businessName.trim(),
      contactName.trim(),
    );
    setLoading(false);

    if (error) {
      Alert.alert('Sign up failed', error);
    }
  };

  const handleApple = async () => {
    setSocialLoading('apple');
    const { error } = await signInWithApple();
    setSocialLoading(null);
    if (error) Alert.alert('Sign up failed', error);
  };

  const handleGoogle = async () => {
    setSocialLoading('google');
    const { error } = await signInWithOAuth('google');
    setSocialLoading(null);
    if (error) Alert.alert('Sign up failed', error);
  };

  const handleFacebook = async () => {
    setSocialLoading('facebook');
    const { error } = await signInWithOAuth('facebook');
    setSocialLoading(null);
    if (error) Alert.alert('Sign up failed', error);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.inner}
          keyboardShouldPersistTaps="handled"
        >
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
            </TouchableOpacity>
          )}

          <View style={styles.header}>
            <Text style={styles.title}>Create your{'\n'}account</Text>
            <Text style={styles.subtitle}>Start generating AI-powered quotes today.</Text>
          </View>

          {/* Social buttons */}
          <View style={styles.socialButtons}>
            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={[styles.socialButton, styles.appleButton]}
                onPress={handleApple}
                disabled={socialLoading !== null}
              >
                {socialLoading === 'apple' ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={20} color="#fff" />
                    <Text style={[styles.socialButtonText, { color: '#fff' }]}>
                      Continue with Apple
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.socialButton, styles.outlineButton]}
              onPress={handleGoogle}
              disabled={socialLoading !== null}
            >
              {socialLoading === 'google' ? (
                <ActivityIndicator color={colors.text.primary} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color="#4285F4" />
                  <Text style={styles.socialButtonText}>Continue with Google</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.socialButton, styles.outlineButton]}
              onPress={handleFacebook}
              disabled={socialLoading !== null}
            >
              {socialLoading === 'facebook' ? (
                <ActivityIndicator color={colors.text.primary} />
              ) : (
                <>
                  <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                  <Text style={styles.socialButtonText}>Continue with Facebook</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Email form toggle */}
          {!showEmailForm ? (
            <TouchableOpacity
              style={[styles.socialButton, styles.outlineButton]}
              onPress={() => setShowEmailForm(true)}
            >
              <Ionicons name="mail-outline" size={18} color={colors.text.secondary} />
              <Text style={styles.socialButtonText}>Sign up with email</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>Business Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Smith Electrical Services"
                placeholderTextColor={colors.text.tertiary}
                value={businessName}
                onChangeText={setBusinessName}
                autoCorrect={false}
              />

              <Text style={styles.label}>Your Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. John Smith"
                placeholderTextColor={colors.text.tertiary}
                value={contactName}
                onChangeText={setContactName}
                autoCorrect={false}
              />

              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.text.tertiary}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="At least 6 characters"
                placeholderTextColor={colors.text.tertiary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleSignUp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryButtonText}>Create Account</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={onSwitchToLogin}>
              <Text style={styles.footerLink}> Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  flex: {
    flex: 1,
  },
  inner: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  backButton: {
    position: 'absolute',
    top: spacing.lg,
    left: 0,
    padding: spacing.sm,
  },
  header: {
    marginBottom: spacing.xxxl,
  },
  title: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
  },
  socialButtons: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: layout.buttonHeight,
    borderRadius: radii.md,
    gap: spacing.md,
  },
  appleButton: {
    backgroundColor: '#000',
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  socialButtonText: {
    ...typography.button,
    color: colors.text.primary,
  },
  divider: {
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
  form: {
    marginBottom: spacing.xxl,
  },
  label: {
    ...typography.labelSm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
    marginTop: spacing.xl,
  },
  input: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    ...typography.body,
    color: colors.text.primary,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xxl,
  },
  buttonDisabled: {
    opacity: 0.3,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.white,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  footerText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  footerLink: {
    ...typography.bodySm,
    fontFamily: 'Mulish_600SemiBold',
    color: colors.text.primary,
    textDecorationLine: 'underline',
  },
});
