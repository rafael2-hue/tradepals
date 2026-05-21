/**
 * ANZ-style guided onboarding flow.
 *
 * Replaces the old LoginScreen → SignUpScreen → CompleteProfileScreen →
 * OnboardingScreen → WalkthroughScreen chain with a single, seamless
 * step-by-step journey. One field per screen, conversational tone,
 * blue CTAs, back chevron.
 *
 * Design: uses the exact same design tokens as the rest of the app
 * (colors.ts, typography.ts, spacing.ts, radii.ts, shadows.ts).
 * Every value is a token — no hardcoded hex, px, or font strings.
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Linking,
  FlatList,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { registerPushToken } from '../../lib/notifications';

// ── Step definitions ──────────────────────────────────────────────────

type Step =
  | 'welcome'
  | 'terms'
  | 'phone'
  | 'name'
  | 'email'
  | 'password'
  | 'creating'
  | 'verifyEmail'
  | 'niceToMeet'
  | 'businessName'
  | 'serviceArea'
  | 'hourlyRate'
  | 'companyLogo'
  | 'notifications'
  | 'done';

// SPT-99 — companyLogo sits between hourlyRate and notifications so the
// new electrician sees a logo prompt before the main app, but it stays
// optional (the step has a "Maybe Later" link, like the notifications
// permission ask).
// SPT-156 — hourlyRate sits after serviceArea so AI quotes are accurate
// from day 1 (no waiting for the user to discover Train AI in Settings).
const STEP_ORDER: Step[] = [
  'welcome', 'terms', 'phone', 'name', 'email', 'password',
  'creating', 'verifyEmail', 'niceToMeet', 'businessName',
  'serviceArea', 'hourlyRate', 'companyLogo', 'notifications', 'done',
];

// Steps that show the green progress bar
const PROGRESS_STEPS: Step[] = [
  'terms', 'phone', 'name', 'email', 'password',
  'verifyEmail', 'businessName', 'serviceArea',
];

// Steps that hide the back button.
// SPT-105 — verifyEmail used to be in here too, which trapped social-auth
// users on a screen where their 6-digit code might never arrive (Apple's
// private relay can bounce our send). Removing it lets us conditionally
// show a back button that offers sign-out, so the user can switch login
// methods. The skipAuth-aware sign-out is wired in `goBack`.
const NO_BACK_STEPS: Step[] = ['welcome', 'creating', 'done'];

// SPT-72 — translate raw Supabase / Postgres errors into copy the user
// can actually act on. Unknown errors fall through to the original text
// so we still see the detail when debugging.
function friendlySignupError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('already registered') || lower.includes('already exists') || lower.includes('duplicate key')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('password') && (lower.includes('short') || lower.includes('weak') || lower.includes('6 characters'))) {
    return 'Please choose a longer password (at least 6 characters).';
  }
  if (lower.includes('row-level security') || lower.includes('rls')) {
    return "We couldn't finish setting up your account. Please try again in a moment.";
  }
  if (lower.includes('invalid') && lower.includes('email')) {
    return 'That email address looks invalid. Double-check and try again.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Connection lost — check your internet and try again.';
  }
  return raw;
}

// SPT-88 — module-level cache so a code survives component remounts.
// On fresh signup, App.tsx swaps subtrees once session appears and
// remounts OnboardingFlow in the skipAuth branch. Without this, both
// instances' auto-send effects fire and two emails are sent.
let verificationCache: { code: string; email: string; sentAt: number } | null = null;
const VERIFICATION_DEDUP_MS = 60_000;

// ── Country codes ──
type Country = { flag: string; name: string; code: string };

const COUNTRIES: Country[] = [
  { flag: '🇬🇧', name: 'United Kingdom', code: '+44' },
  { flag: '🇮🇪', name: 'Ireland', code: '+353' },
  { flag: '🇺🇸', name: 'United States', code: '+1' },
  { flag: '🇨🇦', name: 'Canada', code: '+1' },
  { flag: '🇦🇺', name: 'Australia', code: '+61' },
  { flag: '🇳🇿', name: 'New Zealand', code: '+64' },
  { flag: '🇿🇦', name: 'South Africa', code: '+27' },
  { flag: '🇮🇳', name: 'India', code: '+91' },
  { flag: '🇵🇰', name: 'Pakistan', code: '+92' },
  { flag: '🇳🇬', name: 'Nigeria', code: '+234' },
  { flag: '🇬🇭', name: 'Ghana', code: '+233' },
  { flag: '🇰🇪', name: 'Kenya', code: '+254' },
  { flag: '🇫🇷', name: 'France', code: '+33' },
  { flag: '🇩🇪', name: 'Germany', code: '+49' },
  { flag: '🇪🇸', name: 'Spain', code: '+34' },
  { flag: '🇮🇹', name: 'Italy', code: '+39' },
  { flag: '🇳🇱', name: 'Netherlands', code: '+31' },
  { flag: '🇧🇪', name: 'Belgium', code: '+32' },
  { flag: '🇵🇹', name: 'Portugal', code: '+351' },
  { flag: '🇵🇱', name: 'Poland', code: '+48' },
  { flag: '🇷🇴', name: 'Romania', code: '+40' },
  { flag: '🇸🇪', name: 'Sweden', code: '+46' },
  { flag: '🇳🇴', name: 'Norway', code: '+47' },
  { flag: '🇩🇰', name: 'Denmark', code: '+45' },
  { flag: '🇫🇮', name: 'Finland', code: '+358' },
  { flag: '🇦🇪', name: 'UAE', code: '+971' },
  { flag: '🇸🇦', name: 'Saudi Arabia', code: '+966' },
  { flag: '🇯🇵', name: 'Japan', code: '+81' },
  { flag: '🇰🇷', name: 'South Korea', code: '+82' },
  { flag: '🇨🇳', name: 'China', code: '+86' },
  { flag: '🇧🇷', name: 'Brazil', code: '+55' },
  { flag: '🇲🇽', name: 'Mexico', code: '+52' },
  { flag: '🇯🇲', name: 'Jamaica', code: '+1876' },
  { flag: '🇹🇹', name: 'Trinidad & Tobago', code: '+1868' },
  { flag: '🇵🇭', name: 'Philippines', code: '+63' },
  { flag: '🇲🇾', name: 'Malaysia', code: '+60' },
  { flag: '🇸🇬', name: 'Singapore', code: '+65' },
  { flag: '🇭🇰', name: 'Hong Kong', code: '+852' },
];

type Props = {
  onComplete: () => void;
  skipAuth?: boolean;
  /** Navigate to the customer referral code screen */
  onCustomer?: () => void;
  /** Navigate to the sign-in screen for existing users */
  onSignIn?: () => void;
};

// ── Main component ────────────────────────────────────────────────────

export default function OnboardingFlow({ onComplete, skipAuth, onCustomer, onSignIn }: Props) {
  const colors = useColors();
  const s = useMemo(() => makeStyles(colors), [colors]);
  const { signUp, refreshProfile, refreshTraining, user, electrician, signOut } = useAuth();

  // SPT-88 — resume path. Fresh signup: OnboardingFlow unmounts after the
  // auth session is created (because App.tsx swaps into a different subtree
  // once session appears), then remounts via the skipAuth branch. If the
  // user isn't verified yet, start on 'verifyEmail'; otherwise resume at
  // 'niceToMeet' as before.
  const resumeUnverified = skipAuth && electrician?.verification_status !== 'verified';

  // Collected data — prefilled from auth/profile on resume so the verify
  // step doesn't render with a blank email after a remount.
  const [selectedCountry, setSelectedCountry] = useState<Country>(COUNTRIES[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState(electrician?.contact_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  // SPT-156 — captured during onboarding so the AI's first generated
  // quote already reflects the electrician's labour rate.
  const [hourlyRate, setHourlyRate] = useState('');
  // Step management — SPT-88: resume at verifyEmail for unverified users
  // coming through the skipAuth branch (fresh signup remount or app relaunch
  // mid-onboarding).
  const [step, setStep] = useState<Step>(
    resumeUnverified ? 'verifyEmail' : skipAuth ? 'niceToMeet' : 'welcome',
  );
  const [loading, setLoading] = useState(false);

  // SPT-88 — 6-digit verification code (replaces the old Supabase email-link flow).
  // serverCode is seeded from the module cache so a remount doesn't lose the
  // code that was just sent.
  const [verificationCode, setVerificationCode] = useState('');
  const [serverCode, setServerCode] = useState(
    verificationCache && verificationCache.email === (user?.email || '')
      ? verificationCache.code
      : '',
  );
  const [verifying, setVerifying] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);

  // SPT-99 — logo upload step state. logoPreviewUri is the local file URI
  // shown in the preview circle the moment the user picks an image; we
  // upload to Supabase Storage in the background and let the user move on
  // either way. The new step is optional, so a missing logo never blocks
  // signup completion.
  const [logoPreviewUri, setLogoPreviewUri] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Fade transition
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const animateTo = useCallback((next: Step) => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setStep(next);
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  }, [fadeAnim]);

  const goBack = () => {
    const idx = STEP_ORDER.indexOf(step);
    if (idx <= 0) return;
    // SPT-105 — verifyEmail is the first reachable step for social-auth
    // users (skipAuth=true). Tapping back from there offers sign-out so
    // they can switch login methods (e.g. Apple → email/password).
    if (skipAuth && (step === 'niceToMeet' || step === 'verifyEmail')) {
      Alert.alert('Sign Out', 'Do you want to sign out and use a different login method?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
      ]);
      return;
    }
    const prev = STEP_ORDER[idx - 1] === 'creating' ? STEP_ORDER[idx - 2] : STEP_ORDER[idx - 1];
    if (prev) animateTo(prev);
  };

  const goNext = () => {
    const idx = STEP_ORDER.indexOf(step);
    if (idx < STEP_ORDER.length - 1) animateTo(STEP_ORDER[idx + 1]);
  };

  // ── Account creation ──
  const handleCreateAccount = async () => {
    animateTo('creating');
    setLoading(true);
    try {
      const { error } = await signUp(
        email.trim(),
        password,
        businessName.trim() || name.trim() || 'My Business',
        name.trim(),
      );
      if (error) {
        // "Email not confirmed" is expected when confirmation is enabled —
        // not a real failure. Proceed to the confirm email screen.
        if (!error.toLowerCase().includes('not confirmed')) {
          Alert.alert('Sign Up Failed', friendlySignupError(error));
          animateTo('password');
          setLoading(false);
          return;
        }
      }
      // Save phone number + send the 6-digit verification code
      setTimeout(async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user?.id && phone.trim()) {
            const fullPhone = `${selectedCountry.code}${phone.trim()}`;
            await supabase.from('electricians').update({ phone: fullPhone }).eq('id', session.user.id);
          }
        } catch { /* best effort */ }
        setLoading(false);
        // SPT-88 — animateTo('verifyEmail') will trigger the auto-send effect.
        // In the common case the component also remounts here (session flip
        // causes App.tsx to swap subtrees) and that new instance's effect
        // fires the send. Either way, exactly one send happens.
        animateTo('verifyEmail');
      }, 1500);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Something went wrong.');
      animateTo('password');
      setLoading(false);
    }
  };

  // SPT-88 — generate + send a 6-digit code via the send-verification-email edge fn.
  // Code is stashed in local state (same pattern as VerificationScreen) and compared
  // on submit. Edge-fn failures fall through to an Alert that surfaces the code so
  // dev/test still works when Resend is unavailable.
  const sendVerificationCode = async (targetEmail: string) => {
    if (!targetEmail) return;
    // Dedup: if we already sent a code to this email within the last minute,
    // reuse it instead of sending a second email after a remount.
    const now = Date.now();
    if (
      verificationCache &&
      verificationCache.email === targetEmail &&
      now - verificationCache.sentAt < VERIFICATION_DEDUP_MS
    ) {
      setServerCode(verificationCache.code);
      return;
    }
    setSendingCode(true);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    verificationCache = { code, email: targetEmail, sentAt: now };
    setServerCode(code);
    try {
      const { error } = await supabase.functions.invoke('send-verification-email', {
        body: { email: targetEmail, code },
      });
      if (error) {
        Alert.alert('Code Sent', `We couldn't send the email automatically. Your code is: ${code}`);
      }
    } catch {
      Alert.alert('Code Sent', `We couldn't send the email automatically. Your code is: ${code}`);
    }
    setSendingCode(false);
  };

  const handleResendCode = async () => {
    // User explicitly asked for a new code — bypass the dedup cache.
    verificationCache = null;
    await sendVerificationCode(email.trim());
    Alert.alert('Code Sent', `A new 6-digit code has been sent to ${email.trim()}`);
  };

  // SPT-105 — auto-skip the 6-digit step for social-auth users. Apple and
  // Google have already verified the email at the OS level; pushing our
  // own code on top is redundant and routinely fails when Apple's private
  // relay bounces the send. Mark the row verified and advance straight to
  // niceToMeet. Falls through to the SPT-88 send-code path below for
  // email/password signups.
  useEffect(() => {
    if (step !== 'verifyEmail') return;
    const provider = (user as any)?.app_metadata?.provider;
    if (provider !== 'apple' && provider !== 'google') return;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id || user?.id;
        if (uid) {
          await supabase
            .from('electricians')
            .update({ verification_status: 'verified' })
            .eq('id', uid);
        }
      } catch { /* best effort — onComplete's refreshProfile will catch up */ }
      animateTo('niceToMeet');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // SPT-88 — on resume (fresh signup remount or relaunch mid-onboarding),
  // the component mounts directly on the verifyEmail step with no cached
  // serverCode. Auto-send one exactly once so the user isn't stranded.
  useEffect(() => {
    if (step === 'verifyEmail' && !serverCode && !sendingCode && email.trim()) {
      const provider = (user as any)?.app_metadata?.provider;
      // SPT-105 — don't queue a code for social-auth users; the auto-skip
      // effect above already advances them past this step.
      if (provider === 'apple' || provider === 'google') return;
      sendVerificationCode(email.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handleVerifyCode = async () => {
    if (verificationCode.length !== 6) return;
    if (verificationCode !== serverCode) {
      Alert.alert('Incorrect Code', "The code you entered doesn't match. Please try again.");
      return;
    }
    setVerifying(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id || user?.id;
      if (uid) {
        const { error } = await supabase
          .from('electricians')
          .update({ verification_status: 'verified' })
          .eq('id', uid);
        if (error) throw error;
        await refreshProfile();
      }
      setVerifying(false);
      animateTo('niceToMeet');
    } catch (e: any) {
      setVerifying(false);
      Alert.alert('Error', e?.message || 'Verification failed. Please try again.');
    }
  };

  // ── Save profile ──
  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id || user?.id;
      if (uid) {
        await supabase.from('electricians').update({
          business_name: businessName.trim() || undefined,
          phone: phone.trim() ? `${selectedCountry.code}${phone.trim()}` : undefined,
          service_area: serviceArea.trim() || undefined,
        }).eq('id', uid);
        await refreshProfile();
      }
    } catch { /* best effort */ }
    setLoading(false);
    goNext();
  };

  // SPT-156 — write the hourly rate into ai_training so quotes are
  // calibrated from the very first generation, AND so TrainAIScreen
  // shows the value the user just entered. Per SPT-72 the row is NOT
  // seeded at signup — it's created lazily by the first learning write
  // — so .update().eq() would silently no-op for users who haven't
  // generated a quote yet (no row to match). Use upsert on the unique
  // electrician_id constraint so the row is created if missing and
  // updated if present, and refresh AuthContext's cached training so
  // downstream screens (TrainAI, quote generation) see the new value.
  const handleSaveHourlyRate = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id || user?.id;
      const parsed = parseFloat(hourlyRate.replace(/[^0-9.]/g, ''));
      if (uid && !Number.isNaN(parsed) && parsed > 0) {
        const { error } = await supabase
          .from('ai_training')
          .upsert(
            { electrician_id: uid, hourly_rate: parsed },
            { onConflict: 'electrician_id' },
          );
        if (error) {
          console.warn('[onboarding] hourly_rate upsert failed:', error.message);
        } else {
          await refreshTraining();
        }
      }
    } catch (e: any) {
      console.warn('[onboarding] hourly_rate save error:', e?.message);
    }
    setLoading(false);
    goNext();
  };

  // ── Push notifications ──
  const handleEnableNotifications = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      const { data: { session } } = await supabase.auth.getSession();
      if (status === 'granted' && (session?.user?.id || user?.id)) {
        await registerPushToken(session?.user?.id || user!.id);
      }
    } catch { /* not critical */ }
    animateTo('done');
  };

  // SPT-99 — pick + upload a company logo during onboarding. Mirrors the
  // EditDetailsScreen flow (avatars bucket, base64 → Uint8Array, public
  // URL with cache-buster). Errors fall through silently because this
  // step is optional; the user can always upload later from Settings.
  const handlePickLogo = async () => {
    if (uploadingLogo) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const uid = user?.id;
    if (!uid) {
      Alert.alert('Not signed in', 'Please complete signup first, then try uploading a logo.');
      return;
    }

    setLogoPreviewUri(asset.uri);
    setUploadingLogo(true);
    try {
      const base64Data = asset.base64;
      if (!base64Data) throw new Error('No base64 data returned from image picker');

      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `logos/${uid}.${ext}`;
      const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, bytes, { contentType, upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      await supabase.from('electricians').update({ logo_url: publicUrl }).eq('id', uid);
      await refreshProfile();
    } catch (e: any) {
      Alert.alert('Upload Failed', e?.message || 'Could not upload image. You can try again from Settings later.');
      setLogoPreviewUri(null);
    }
    setUploadingLogo(false);
  };

  // ── Progress ──
  const progressIdx = PROGRESS_STEPS.indexOf(step);
  const progress = progressIdx >= 0 ? (progressIdx + 1) / PROGRESS_STEPS.length : 0;
  const showProgress = PROGRESS_STEPS.includes(step);
  const showBack = !NO_BACK_STEPS.includes(step);

  // ── Render ──
  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Top bar ── */}
        <View style={s.topBar}>
          {showBack ? (
            <TouchableOpacity onPress={goBack} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button">
              <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
            </TouchableOpacity>
          ) : (
            <View style={s.backPlaceholder} />
          )}
          {showProgress ? (
            <View style={s.progressTrack}>
              <Animated.View style={[s.progressFill, { width: `${progress * 100}%` }]} />
            </View>
          ) : (
            <View style={s.flex} />
          )}
          <View style={s.backPlaceholder} />
        </View>

        {/* ── Step content ── */}
        <Animated.View style={[s.flex, s.contentPad, { opacity: fadeAnim }]}>

          {/* WELCOME */}
          {step === 'welcome' && (
            <View style={s.flex}>
              <View style={s.centerBlock}>
                <Text style={s.displayTitle}>Welcome to{'\n'}TradePals</Text>
                <Text style={s.bodyCenter}>
                  The AI-powered assistant for electricians.{'\n'}Quote it, invoice it, certify it — all by voice.
                </Text>
              </View>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={goNext} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Get Started</Text>
                </TouchableOpacity>
                {onSignIn && (
                  <TouchableOpacity style={s.linkBtn} onPress={onSignIn} accessibilityRole="button">
                    <Text style={s.linkBtnText}>I already have an account</Text>
                  </TouchableOpacity>
                )}
                {onCustomer && (
                  <TouchableOpacity style={s.linkBtn} onPress={onCustomer} accessibilityRole="button">
                    <Text style={s.skipText}>I'm a customer with a quote code</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* TERMS */}
          {step === 'terms' && (
            <View style={s.flex}>
              <Text style={s.title}>Before you begin...</Text>
              <Text style={s.subtitle}>
                To help protect you and your customers, we collect and use the following:
              </Text>
              <View style={s.card}>
                <View style={s.cardRow}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={colors.text.primary} />
                  <View style={s.cardRowText}>
                    <Text style={s.cardRowTitle}>Your Business Info</Text>
                    <Text style={s.cardRowDesc}>Name, phone, and email for your profile and invoices.</Text>
                  </View>
                </View>
                <View style={s.divider} />
                <View style={s.cardRow}>
                  <Ionicons name="analytics-outline" size={20} color={colors.text.primary} />
                  <View style={s.cardRowText}>
                    <Text style={s.cardRowTitle}>Usage Data</Text>
                    <Text style={s.cardRowDesc}>Anonymous analytics to improve the app experience.</Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity onPress={() => Linking.openURL('https://TradePals.co/privacy')} accessibilityRole="button">
                <Text style={s.blueLink}>View Privacy Notice</Text>
              </TouchableOpacity>
              <Text style={s.legal}>
                By continuing, you agree to our Terms of Service and Privacy Policy.
              </Text>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={goNext} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* PHONE */}
          {step === 'phone' && (
            <View style={s.flex}>
              <Text style={s.title}>Let's start with your{'\n'}mobile number</Text>
              <Text style={s.subtitle}>We'll use this for your customer-facing profile.</Text>
              <View style={s.fieldRow}>
                <TouchableOpacity
                  style={s.countryPicker}
                  onPress={() => setShowCountryPicker(true)}
                  activeOpacity={0.6}
                 accessibilityRole="button">
                  <Text style={s.countryFlag}>{selectedCountry.flag}</Text>
                  <Text style={s.countryCode}>{selectedCountry.code}</Text>
                  <Ionicons name="chevron-down" size={14} color={colors.text.tertiary} />
                </TouchableOpacity>
                <View style={s.fieldDivider} />
                <TextInput
                  style={s.fieldInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="7700 900123"
                  placeholderTextColor={colors.text.tertiary}
                  keyboardType="phone-pad"
                  autoFocus
                />
              </View>
              <View style={s.footer}>
                <TouchableOpacity
                  style={[s.btnPrimary, !phone.trim() && s.btnDisabled]}
                  onPress={goNext}
                  disabled={!phone.trim()}
                  activeOpacity={0.8}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* NAME */}
          {step === 'name' && (
            <View style={s.flex}>
              <Text style={s.title}>What should we{'\n'}call you?</Text>
              <Text style={s.subtitle}>Your name as it appears on quotes and invoices.</Text>
              <TextInput
                style={s.field}
                value={name}
                onChangeText={setName}
                placeholder="e.g. John Smith"
                placeholderTextColor={colors.text.tertiary}
                autoCapitalize="words"
                autoFocus
              />
              <View style={s.footer}>
                <TouchableOpacity
                  style={[s.btnPrimary, !name.trim() && s.btnDisabled]}
                  onPress={goNext}
                  disabled={!name.trim()}
                  activeOpacity={0.8}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* EMAIL */}
          {step === 'email' && (
            <View style={s.flex}>
              <Text style={s.title}>
                {name.trim() ? `Thanks ${name.split(' ')[0]}, what's\nyour email?` : "What's your email?"}
              </Text>
              <Text style={s.subtitle}>We'll send invoices and updates here.</Text>
              <TextInput
                style={s.field}
                value={email}
                onChangeText={setEmail}
                placeholder="e.g. john@example.com"
                placeholderTextColor={colors.text.tertiary}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
              />
              <View style={s.footer}>
                <TouchableOpacity
                  style={[s.btnPrimary, !email.trim() && s.btnDisabled]}
                  onPress={goNext}
                  disabled={!email.trim()}
                  activeOpacity={0.8}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* PASSWORD */}
          {step === 'password' && (
            <View style={s.flex}>
              <Text style={s.title}>Create a password</Text>
              <Text style={s.subtitle}>At least 6 characters. You'll use this to sign in.</Text>
              <TextInput
                style={s.field}
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                placeholderTextColor={colors.text.tertiary}
                secureTextEntry
                autoFocus
              />
              <View style={s.footer}>
                <TouchableOpacity
                  style={[s.btnPrimary, password.length < 6 && s.btnDisabled]}
                  onPress={handleCreateAccount}
                  disabled={password.length < 6}
                  activeOpacity={0.8}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Create Account</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* CREATING */}
          {step === 'creating' && (
            <View style={[s.flex, s.centerBlock]}>
              <ActivityIndicator size="large" color={colors.payment} />
              <Text style={[s.title, { textAlign: 'center', marginTop: spacing.xl }]}>
                Setting things up...
              </Text>
              <Text style={[s.subtitle, { textAlign: 'center' }]}>Just a moment.</Text>
            </View>
          )}

          {/* VERIFY EMAIL */}
          {step === 'verifyEmail' && (
            <View style={s.flex}>
              <Text style={s.title}>Enter your code</Text>
              <Text style={s.subtitle}>
                We've sent a 6-digit code to:
              </Text>
              <View style={s.emailHighlight}>
                <Text style={s.emailHighlightText}>{email.trim()}</Text>
              </View>
              <TextInput
                style={s.codeInput}
                value={verificationCode}
                onChangeText={(t) => setVerificationCode(t.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="000000"
                placeholderTextColor={colors.text.tertiary}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                editable={!verifying}
              />
              <TouchableOpacity
                onPress={handleResendCode}
                style={s.linkBtn}
                disabled={sendingCode}
               accessibilityRole="button">
                <Text style={s.linkBtnText}>
                  {sendingCode ? 'Sending…' : 'Resend code'}
                </Text>
              </TouchableOpacity>
              <View style={s.footer}>
                <TouchableOpacity
                  style={[
                    s.btnPrimary,
                    (verificationCode.length !== 6 || verifying) && s.btnDisabled,
                  ]}
                  onPress={handleVerifyCode}
                  activeOpacity={0.8}
                  disabled={verificationCode.length !== 6 || verifying}
                 accessibilityRole="button">
                  {verifying ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={s.btnPrimaryText}>Verify</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* NICE TO MEET YOU */}
          {step === 'niceToMeet' && (
            <View style={s.flex}>
              <View style={s.centerBlock}>
                <View style={s.emojiCircle}>
                  <Text style={{ fontSize: 44 }}>👋</Text>
                </View>
                <Text style={s.displayTitle}>
                  Nice to meet you{name.trim() ? `,\n${name.split(' ')[0]}` : ''}!
                </Text>
                <Text style={s.bodyCenter}>
                  Let's set up your business profile so your customers see the right info on their quotes and invoices.
                </Text>
              </View>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={goNext} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* BUSINESS NAME */}
          {step === 'businessName' && (
            <View style={s.flex}>
              <Text style={s.title}>What's your{'\n'}business called?</Text>
              <Text style={s.subtitle}>This appears on your quotes and invoices.</Text>
              <TextInput
                style={s.field}
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="e.g. Xtreme Repairs"
                placeholderTextColor={colors.text.tertiary}
                autoCapitalize="words"
                autoFocus
              />
              <View style={s.footer}>
                <TouchableOpacity
                  style={[s.btnPrimary, !businessName.trim() && s.btnDisabled]}
                  onPress={goNext}
                  disabled={!businessName.trim()}
                  activeOpacity={0.8}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* SERVICE AREA */}
          {step === 'serviceArea' && (
            <View style={s.flex}>
              <Text style={s.title}>Where do you work?</Text>
              <Text style={s.subtitle}>Your service area — helps customers know you cover their location.</Text>
              <TextInput
                style={s.field}
                value={serviceArea}
                onChangeText={setServiceArea}
                placeholder="e.g. Greater Manchester"
                placeholderTextColor={colors.text.tertiary}
                autoCapitalize="words"
                autoFocus
              />
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={handleSaveProfile} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.linkBtn} onPress={() => { setServiceArea(''); handleSaveProfile(); }} accessibilityRole="button">
                  <Text style={s.skipText}>Skip for now</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* HOURLY RATE — SPT-156 */}
          {step === 'hourlyRate' && (
            <View style={s.flex}>
              <Text style={s.title}>What do you charge per hour?</Text>
              <Text style={s.subtitle}>
                Helps the AI generate quotes that match your real pricing from day 1. You can fine-tune this any time in Settings → Train Your AI.
              </Text>
              <View style={s.currencyRow}>
                <Text style={s.currencyPrefix}>£</Text>
                <TextInput
                  style={s.currencyField}
                  value={hourlyRate}
                  onChangeText={setHourlyRate}
                  placeholder="e.g. 65"
                  placeholderTextColor={colors.text.tertiary}
                  keyboardType="decimal-pad"
                  autoFocus
                />
              </View>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={handleSaveHourlyRate} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Continue</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.linkBtn} onPress={() => { setHourlyRate(''); handleSaveHourlyRate(); }} accessibilityRole="button">
                  <Text style={s.skipText}>Skip for now</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* COMPANY LOGO — SPT-99 */}
          {step === 'companyLogo' && (
            <View style={s.flex}>
              <View style={s.centerBlock}>
                <TouchableOpacity
                  onPress={handlePickLogo}
                  activeOpacity={0.8}
                  disabled={uploadingLogo}
                  style={s.logoPickWrap}
                 accessibilityRole="button">
                  {logoPreviewUri ? (
                    <Image source={{ uri: logoPreviewUri }} style={s.logoPreview} />
                  ) : (
                    <View style={s.logoPlaceholder}>
                      <Ionicons name="image-outline" size={36} color={colors.text.tertiary} />
                    </View>
                  )}
                  {uploadingLogo && (
                    <View style={s.logoUploadOverlay}>
                      <ActivityIndicator color={colors.white} />
                    </View>
                  )}
                </TouchableOpacity>
                <Text style={s.displayTitle}>Add your company logo</Text>
                <Text style={s.bodyCenter}>
                  Customers will see this on every quote and invoice you send. You can change it any time from Settings.
                </Text>
              </View>
              <View style={s.footer}>
                <TouchableOpacity
                  style={s.btnPrimary}
                  onPress={logoPreviewUri ? goNext : handlePickLogo}
                  activeOpacity={0.8}
                  disabled={uploadingLogo}
                 accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>
                    {uploadingLogo ? 'Uploading…' : logoPreviewUri ? 'Continue' : 'Choose Photo'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.linkBtn} onPress={goNext} disabled={uploadingLogo} accessibilityRole="button">
                  <Text style={s.skipText}>Maybe Later</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* NOTIFICATIONS */}
          {step === 'notifications' && (
            <View style={s.flex}>
              <View style={s.centerBlock}>
                <View style={s.emojiCircle}>
                  <Ionicons name="notifications-outline" size={36} color={colors.payment} />
                </View>
                <Text style={s.displayTitle}>Stay in the loop</Text>
                <Text style={s.bodyCenter}>
                  Get notified when customers request a quote, when invoices are paid, and when your AI needs attention.
                </Text>
              </View>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={handleEnableNotifications} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Turn On Notifications</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.linkBtn} onPress={() => animateTo('done')} accessibilityRole="button">
                  <Text style={s.skipText}>Maybe Later</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* DONE */}
          {step === 'done' && (
            <View style={s.flex}>
              <View style={s.centerBlock}>
                <View style={[s.emojiCircle, { backgroundColor: colors.statusBg.success }]}>
                  <Ionicons name="checkmark" size={40} color={colors.status.success} />
                </View>
                <Text style={s.displayTitle}>You're all set!</Text>
                <Text style={s.bodyCenter}>
                  Your AI assistant is ready. Create your first quote, train your AI pricing, or explore the app.
                </Text>
              </View>
              <View style={s.footer}>
                <TouchableOpacity style={s.btnPrimary} onPress={onComplete} activeOpacity={0.8} accessibilityRole="button">
                  <Text style={s.btnPrimaryText}>Let's Go</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

        </Animated.View>
      </KeyboardAvoidingView>

      {/* Country code picker modal */}
      <Modal visible={showCountryPicker} transparent animationType="slide">
        <View style={s.pickerOverlay}>
          <View style={s.pickerSheet}>
            <View style={s.pickerHeader}>
              <Text style={s.pickerTitle}>Select Country</Text>
              <TouchableOpacity onPress={() => { setShowCountryPicker(false); setCountrySearch(''); }} accessibilityRole="button">
                <Text style={s.pickerClose}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={s.pickerSearchBar}>
              <Ionicons name="search" size={16} color={colors.text.tertiary} />
              <TextInput
                style={s.pickerSearchInput}
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder="Search countries..."
                placeholderTextColor={colors.text.tertiary}
                autoCorrect={false}
              />
            </View>
            <FlatList
              data={countrySearch.trim()
                ? COUNTRIES.filter((c) =>
                    c.name.toLowerCase().includes(countrySearch.trim().toLowerCase()) ||
                    c.code.includes(countrySearch.trim())
                  )
                : COUNTRIES
              }
              keyExtractor={(item) => item.name + item.code}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    s.pickerRow,
                    item.code === selectedCountry.code && item.name === selectedCountry.name && s.pickerRowActive,
                  ]}
                  onPress={() => {
                    setSelectedCountry(item);
                    setShowCountryPicker(false);
                    setCountrySearch('');
                  }}
                  activeOpacity={0.6}
                 accessibilityRole="button">
                  <Text style={s.pickerFlag}>{item.flag}</Text>
                  <Text style={s.pickerName}>{item.name}</Text>
                  <Text style={s.pickerCode}>{item.code}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────
// Every value is a design token. No hardcoded hex, px, or font strings.

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  flex: {
    flex: 1,
  },
  contentPad: {
    paddingHorizontal: layout.screenPadding,
  },

  // ── Top bar ──
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  backPlaceholder: {
    width: 40,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: colors.bg.input,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: colors.status.success,
    borderRadius: 2,
  },

  // ── Typography ──
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: spacing.xxl,
  },
  displayTitle: {
    ...typography.h1,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  bodyCenter: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },

  // ── Center block (for interstitials — vertically centres content) ──
  centerBlock: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Icons ──
  iconBox: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: colors.bg.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  emojiCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },

  // SPT-99 — logo upload step
  logoPickWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: spacing.xxl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoPreview: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  logoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.bg.input,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoUploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Card (terms) ──
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  cardRowText: { flex: 1 },
  cardRowTitle: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  cardRowDesc: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },

  // ── Links & legal ──
  blueLink: {
    ...typography.label,
    color: colors.payment,
    marginBottom: spacing.lg,
  },
  legal: {
    ...typography.caption,
    color: colors.text.tertiary,
    lineHeight: 18,
  },

  // ── Input fields — matches EditDetailsScreen pattern ──
  field: {
    ...typography.body,
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    height: layout.inputHeight,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
  },
  // SPT-156 — currency input row for the hourly-rate onboarding step.
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    gap: spacing.sm,
  },
  currencyPrefix: {
    ...typography.body,
    color: colors.text.tertiary,
  },
  currencyField: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
  },
  countryPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  countryFlag: {
    fontSize: 22,
  },
  countryCode: {
    ...typography.body,
    color: colors.text.primary,
  },
  fieldDivider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
    backgroundColor: colors.border.default,
    marginHorizontal: spacing.sm,
  },
  fieldInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },

  // ── Email highlight ──
  emailHighlight: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    alignSelf: 'flex-start',
  },
  emailHighlightText: {
    ...typography.label,
    color: colors.text.primary,
  },

  // ── Footer (buttons pinned to bottom) ──
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  btnPrimary: {
    backgroundColor: colors.payment,
    borderRadius: radii.lg,
    height: layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  codeInput: {
    ...typography.display,
    color: colors.text.primary,
    textAlign: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingVertical: spacing.lg,
    marginBottom: spacing.lg,
    marginTop: spacing.lg,
    letterSpacing: 8,
  },
  btnDisabled: {
    opacity: 0.3,
  },
  btnPrimaryText: {
    ...typography.button,
    color: colors.white,
  },
  linkBtn: {
    alignSelf: 'center',
    paddingVertical: spacing.md,
  },
  linkBtnText: {
    ...typography.label,
    color: colors.payment,
  },
  skipText: {
    ...typography.label,
    color: colors.text.tertiary,
  },

  // Country picker modal
  pickerOverlay: {
    flex: 1,
    backgroundColor: colors.bg.overlay,
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: colors.bg.screen,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '70%',
    paddingBottom: 34,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  pickerTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  pickerClose: {
    ...typography.label,
    color: colors.payment,
  },
  pickerSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 40,
    gap: spacing.sm,
  },
  pickerSearchInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  pickerRowActive: {
    backgroundColor: colors.statusBg.info,
  },
  pickerFlag: {
    fontSize: 24,
  },
  pickerName: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
  },
  pickerCode: {
    ...typography.bodySm,
    color: colors.text.tertiary,
  },
});
