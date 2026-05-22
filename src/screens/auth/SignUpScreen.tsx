import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  Dimensions,
  StatusBar,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { useAuth } from '../../contexts/AuthContext';
import { AppTextInput, Button, IconButton } from '../../components/ui';
import { usePostHog } from 'posthog-react-native';
import { trackSignUp } from '../../lib/analytics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const IMAGE_HEIGHT = SCREEN_HEIGHT * 0.50;
const DARK_BG = '#111214';
const FOOTER_BG = '#1A1C1F';

export default function SignUpScreen({ onSwitchToLogin, onBack }: { onSwitchToLogin: () => void; onBack?: () => void }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { signUp, signInWithApple, signInWithOAuth } = useAuth();
  const posthog = usePostHog();
  const insets = useSafeAreaInsets();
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
      return;
    }
    trackSignUp(posthog, 'email');
  };

  const handleApple = async () => {
    setSocialLoading('apple');
    const { error } = await signInWithApple();
    setSocialLoading(null);
    if (error) {
      Alert.alert('Sign up failed', error);
      return;
    }
    trackSignUp(posthog, 'apple');
  };

  const handleGoogle = async () => {
    setSocialLoading('google');
    const { error } = await signInWithOAuth('google');
    setSocialLoading(null);
    if (error) {
      Alert.alert('Sign up failed', error);
      return;
    }
    trackSignUp(posthog, 'google');
  };

  // ── Email form view (no image, full dark background) ──
  if (showEmailForm) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[styles.formScrollContent, { paddingTop: insets.top + spacing.md }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity
              onPress={() => setShowEmailForm(false)}
              style={styles.formBackBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-back" size={20} color="rgba(255,255,255,0.6)" />
              <Text style={styles.formBackText}>Back</Text>
            </TouchableOpacity>

            <View style={styles.brandRow}>
              <Image source={require('../../../assets/icon.png')} style={styles.brandIcon} />
              <Text style={styles.brandName}>TradePals</Text>
            </View>
            <Text style={styles.formHeadline}>Create your account</Text>

            <AppTextInput
              label="Business Name"
              placeholder="e.g. Smith Electrical Services"
              value={businessName}
              onChangeText={setBusinessName}
              autoCorrect={false}
              dark
            />
            <AppTextInput
              label="Your Name"
              placeholder="e.g. John Smith"
              value={contactName}
              onChangeText={setContactName}
              autoCorrect={false}
              containerStyle={{ marginTop: spacing.md }}
              dark
            />
            <AppTextInput
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              containerStyle={{ marginTop: spacing.md }}
              dark
            />
            <AppTextInput
              label="Password"
              placeholder="At least 6 characters"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              containerStyle={{ marginTop: spacing.md }}
              dark
            />
            <Button
              title="Create Account"
              onPress={handleSignUp}
              variant="primary"
              loading={loading}
              style={{ marginTop: spacing.xl }}
            />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
            <View style={styles.footerInner}>
              <Text style={styles.footerText}>Have an account? </Text>
              <TouchableOpacity onPress={onSwitchToLogin}>
                <Text style={styles.footerLink}>Log in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ── Landing view (image + social pills) ──
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Back button */}
      {onBack && (
        <View style={[styles.backButtonWrap, { top: insets.top + spacing.sm }]}>
          <IconButton variant="onDark" onPress={onBack} accessibilityLabel="Go back">
            <Ionicons name="chevron-back" size={20} color={colors.white} />
          </IconButton>
        </View>
      )}

      {/* Hero image with real gradient */}
      <View style={styles.imageContainer}>
        <Image
          source={require('../../../assets/auth-hero.jpg')}
          style={styles.heroImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['transparent', DARK_BG]}
          style={styles.imageGradient}
        />
      </View>

      {/* Dark content area */}
      <View style={styles.darkSection}>
        <View style={styles.brandRow}>
          <Image source={require('../../../assets/icon.png')} style={styles.brandIcon} />
          <Text style={styles.brandName}>TradePals</Text>
        </View>
        <Text style={styles.tagline}>Instant AI quotes for electrical work</Text>

        <View style={styles.socialRow}>
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={styles.socialPill}
              onPress={handleApple}
              disabled={socialLoading !== null}
              activeOpacity={0.8}
            >
              {socialLoading === 'apple' ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <Ionicons name="logo-apple" size={22} color="#000" />
              )}
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.socialPill}
            onPress={handleGoogle}
            disabled={socialLoading !== null}
            activeOpacity={0.8}
          >
            {socialLoading === 'google' ? (
              <ActivityIndicator size="small" color="#4285F4" />
            ) : (
              <Ionicons name="logo-google" size={20} color="#4285F4" />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.socialPill}
            onPress={() => setShowEmailForm(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="mail" size={20} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setShowEmailForm(true)} activeOpacity={0.7}>
          <Text style={styles.moreOptions}>More Options</Text>
        </TouchableOpacity>

        <Text style={styles.termsText}>
          By continuing, you agree to TradePals's{' '}
          <Text style={styles.termsLink}>Terms of Use</Text> and{' '}
          <Text style={styles.termsLink}>Privacy Policy</Text>
        </Text>
      </View>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.footerInner}>
          <Text style={styles.footerText}>Have an account? </Text>
          <TouchableOpacity onPress={onSwitchToLogin}>
            <Text style={styles.footerLink}>Log in</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DARK_BG,
  },
  backButtonWrap: {
    position: 'absolute',
    left: spacing.lg,
    zIndex: 10,
  },
  flex: {
    flex: 1,
  },

  // ─── Hero image ───
  imageContainer: {
    height: IMAGE_HEIGHT,
    width: SCREEN_WIDTH,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  imageGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: IMAGE_HEIGHT * 0.5,
  },

  // ─── Dark section ───
  darkSection: {
    flex: 1,
    backgroundColor: DARK_BG,
    paddingHorizontal: layout.screenPadding,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  brandName: {
    ...typography.h1,
    color: colors.white,
    lineHeight: 32,
  },
  tagline: {
    ...typography.body,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },

  // ─── Social pills ───
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  socialPill: {
    width: 80,
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },

  moreOptions: {
    ...typography.label,
    color: colors.white,
    marginBottom: spacing.xxl,
  },

  // ─── Terms ───
  termsText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.35)',
    textAlign: 'center',
    lineHeight: 20,
  },
  termsLink: {
    color: 'rgba(255,255,255,0.6)',
    ...typography.captionBold,
  },

  // ─── Footer ───
  footer: {
    backgroundColor: FOOTER_BG,
  },
  footerInner: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  footerText: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.45)',
  },
  footerLink: {
    ...typography.label,
    fontSize: 14,
    color: colors.white,
  },

  // ─── Email form view ───
  formScrollContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
  },
  formBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xxl,
    alignSelf: 'flex-start',
  },
  formBackText: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.6)',
  },
  formHeadline: {
    ...typography.h2,
    color: colors.white,
    marginBottom: spacing.xxl,
  },
});
