import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  ScrollView,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SERVICE_CATEGORIES = [
  'Consumer Units / Fuse Boards',
  'Rewiring (Full / Partial)',
  'Socket Installation',
  'Lighting Installation',
  'Fault Finding',
  'EV Charger Installation',
  'Fire Alarm / Smoke Detectors',
  'Security / CCTV',
  'Outdoor / Garden Electrics',
  'Commercial Electrical',
  'Testing & Inspection (EICR)',
  'Emergency Call Out',
];

const TOTAL_STEPS = 4;

type OnboardingState = {
  hourly_rate: string;
  callout_fee: string;
  vat_registered: boolean;
  services_offered: Record<string, boolean>;
  service_area: string;
};

export default function OnboardingScreen() {
  const { user, electrician, refreshTraining, signOut } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const [data, setData] = useState<OnboardingState>({
    hourly_rate: '',
    callout_fee: '',
    vat_registered: false,
    services_offered: {},
    service_area: '',
  });

  const animateTransition = (nextStep: number) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setStep(nextStep);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
      animateTransition(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      animateTransition(step - 1);
    }
  };

  const handleFinish = async () => {
    if (!user) return;
    setSaving(true);

    const hourlyRate = parseFloat(data.hourly_rate) || null;
    const calloutFee = parseFloat(data.callout_fee) || null;

    const { error } = await supabase
      .from('ai_training')
      .update({
        hourly_rate: hourlyRate,
        callout_fee: calloutFee,
        vat_registered: data.vat_registered,
        services_offered: data.services_offered,
        service_area: data.service_area || null,
      })
      .eq('electrician_id', user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Error', 'Failed to save. Please try again.');
      return;
    }

    await refreshTraining();
  };

  const toggleService = (service: string) => {
    setData((prev) => ({
      ...prev,
      services_offered: {
        ...prev.services_offered,
        [service]: !prev.services_offered[service],
      },
    }));
  };

  const selectedServicesCount = Object.values(data.services_offered).filter(Boolean).length;

  const canProceed = () => {
    switch (step) {
      case 0: return true;
      case 1: return !!data.hourly_rate.trim();
      case 2: return selectedServicesCount > 0;
      case 3: return true;
      default: return true;
    }
  };

  const renderProgressStrip = () => (
    <View style={styles.progressStrip}>
      <View style={styles.progressSegments}>
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.progressSegment,
              !isWelcome && styles.progressSegmentLight,
              i <= step && styles.progressSegmentFilled,
            ]}
          />
        ))}
      </View>
      <Text style={[styles.progressLabel, !isWelcome && styles.progressLabelLight]}>
        Step {step + 1} of {TOTAL_STEPS}
      </Text>
    </View>
  );

  const renderWelcome = () => (
    <View style={styles.welcomeContainer}>
      <View style={styles.welcomeIconCircle}>
        <Ionicons name="flash" size={40} color={colors.primary} />
      </View>

      <Text style={styles.welcomeTitle}>Let's set up{'\n'}your AI</Text>
      <Text style={styles.welcomeSubtitle}>
        We'll walk you through a few quick steps to configure your AI quoting assistant. This takes about 2 minutes.
      </Text>

      <View style={styles.benefitsList}>
        {[
          { icon: 'cash-outline' as const, label: 'Pricing', text: 'Set your rates' },
          { icon: 'construct-outline' as const, label: 'Services', text: 'Choose what you offer' },
          { icon: 'location-outline' as const, label: 'Service Area', text: 'Where you cover' },
        ].map((item, i) => (
          <View key={i} style={styles.benefitRow}>
            <View style={styles.benefitIcon}>
              <Ionicons name={item.icon} size={20} color={colors.accent} />
            </View>
            <View style={styles.benefitTextWrap}>
              <Text style={styles.benefitLabel}>{item.label}</Text>
              <Text style={styles.benefitText}>{item.text}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const renderPricing = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Your pricing</Text>
      <Text style={styles.stepDescription}>
        Set your base rates. The AI uses these to calculate accurate quotes for your customers.
      </Text>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Hourly Rate</Text>
        <View style={styles.underlineInput}>
          <Text style={styles.currencyInline}>{'\u00A3'}</Text>
          <TextInput
            style={styles.underlineField}
            value={data.hourly_rate}
            onChangeText={(v) => setData({ ...data, hourly_rate: v })}
            keyboardType="decimal-pad"
            placeholder="65"
            placeholderTextColor={colors.text.tertiary}
            autoFocus
          />
          <Text style={styles.inputSuffix}>/ hour</Text>
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Callout Fee</Text>
        <View style={styles.underlineInput}>
          <Text style={styles.currencyInline}>{'\u00A3'}</Text>
          <TextInput
            style={styles.underlineField}
            value={data.callout_fee}
            onChangeText={(v) => setData({ ...data, callout_fee: v })}
            keyboardType="decimal-pad"
            placeholder="80"
            placeholderTextColor={colors.text.tertiary}
          />
        </View>
        <Text style={styles.fieldHint}>Optional — charged for attending site</Text>
      </View>

      <View style={styles.formGroup}>
        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <Text style={styles.fieldLabel}>VAT Registered</Text>
            <Text style={styles.fieldHint}>Quotes will include 20% VAT</Text>
          </View>
          <Switch
            value={data.vat_registered}
            onValueChange={(v) => setData({ ...data, vat_registered: v })}
            trackColor={{ false: colors.border.default, true: colors.accent }}
            thumbColor={colors.white}
            ios_backgroundColor={colors.border.default}
          />
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Service Area</Text>
        <TextInput
          style={styles.textInput}
          value={data.service_area}
          onChangeText={(v) => setData({ ...data, service_area: v })}
          placeholder="e.g. London, Surrey, Kent"
          placeholderTextColor={colors.text.tertiary}
        />
        <Text style={styles.fieldHint}>Optional — helps the AI give location context</Text>
      </View>
    </View>
  );

  const renderServices = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Services you offer</Text>
      <Text style={styles.stepDescription}>
        Select the services you provide. The AI will only quote for these.
      </Text>

      {/* 2-column grid of tappable cards */}
      <View style={styles.servicesGrid}>
        {SERVICE_CATEGORIES.map((service) => {
          const active = !!data.services_offered[service];
          return (
            <TouchableOpacity
              key={service}
              style={[styles.serviceCard, active && styles.serviceCardActive]}
              onPress={() => toggleService(service)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={active ? 'checkmark-circle' : 'add-circle-outline'}
                size={20}
                color={active ? colors.white : colors.text.tertiary}
              />
              <Text
                style={[styles.serviceCardText, active && styles.serviceCardTextActive]}
                numberOfLines={2}
              >
                {service}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.servicesCount}>
        {selectedServicesCount} service{selectedServicesCount !== 1 ? 's' : ''} selected
      </Text>
    </View>
  );

  const renderDone = () => (
    <View style={styles.doneContainer}>
      <View style={styles.doneIconCircle}>
        <Ionicons name="checkmark" size={40} color={colors.white} />
      </View>

      <Text style={styles.doneTitle}>You're all set</Text>
      <Text style={styles.doneSubtitle}>
        Your AI assistant is ready to start generating quotes for{' '}
        {electrician?.business_name || 'your business'}.
      </Text>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Quick summary</Text>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Hourly rate</Text>
          <Text style={styles.summaryValue}>
            {data.hourly_rate ? `\u00A3${data.hourly_rate}/hr` : 'Not set'}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Callout fee</Text>
          <Text style={styles.summaryValue}>
            {data.callout_fee ? `\u00A3${data.callout_fee}` : 'None'}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Services</Text>
          <Text style={styles.summaryValue}>{selectedServicesCount} selected</Text>
        </View>
        {data.vat_registered && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>VAT</Text>
            <Text style={styles.summaryValue}>Registered (20%)</Text>
          </View>
        )}
      </View>

      <Text style={styles.doneHint}>
        You can fine-tune everything later in Settings
      </Text>
    </View>
  );

  const renderStep = () => {
    switch (step) {
      case 0: return renderWelcome();
      case 1: return renderPricing();
      case 2: return renderServices();
      case 3: return renderDone();
      default: return null;
    }
  };

  // Welcome step = full navy bg, other steps = white bg
  const isWelcome = step === 0;

  return (
    <SafeAreaView
      style={[styles.container, isWelcome && styles.containerNavy]}
      edges={['top', 'bottom']}
    >
      <StatusBar barStyle={isWelcome ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Navy progress strip */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {step > 0 && step < TOTAL_STEPS - 1 ? (
              <TouchableOpacity onPress={handleBack} style={styles.headerBackButton} activeOpacity={0.6}>
                <Ionicons name="chevron-back" size={24} color={isWelcome ? colors.white : colors.text.primary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.headerBackButton} />
            )}
            {step === 0 ? (
              <TouchableOpacity onPress={signOut} style={styles.headerAction} activeOpacity={0.6}>
                <Text style={styles.signOutText}>Sign out</Text>
              </TouchableOpacity>
            ) : step < TOTAL_STEPS - 1 ? (
              <TouchableOpacity
                onPress={() => animateTransition(TOTAL_STEPS - 1)}
                style={styles.headerAction}
                activeOpacity={0.6}
              >
                <Text style={[styles.skipText, !isWelcome && styles.skipTextDark]}>Skip</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerAction} />
            )}
          </View>
          {renderProgressStrip()}
        </View>

        {/* Step Content */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            {renderStep()}
          </Animated.View>
        </ScrollView>

        {/* Bottom Button */}
        <View style={[styles.bottomBar, isWelcome && styles.bottomBarNavy]}>
          {step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity
              style={[
                styles.primaryButton,
                isWelcome && styles.primaryButtonAmber,
                !canProceed() && styles.buttonDisabled,
              ]}
              onPress={handleNext}
              disabled={!canProceed()}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>
                {step === 0 ? "Let's go" : 'Continue'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryButton, styles.primaryButtonAmber, saving && { opacity: 0.5 }]}
              onPress={handleFinish}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.primaryButtonText}>Start Quoting</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.white} />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  containerNavy: {
    backgroundColor: colors.primary,
  },

  // ── Header ────────────────────────────────────────────────
  header: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerBackButton: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBackArrow: {
    color: colors.white,
    fontSize: 22,
    ...typography.h2,
  },
  headerBackArrowDark: {
    color: colors.accent,
  },
  headerAction: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  signOutText: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.7)',
  },
  skipText: {
    ...typography.label,
    color: 'rgba(255,255,255,0.7)',
  },
  skipTextDark: {
    color: colors.text.secondary,
  },

  // ── Progress strip ─────────────────────────────────────────
  progressStrip: {
    gap: spacing.sm,
  },
  progressSegments: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  progressSegment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.hero.overlayLight,
  },
  progressSegmentFilled: {
    backgroundColor: colors.accent,
  },
  progressLabel: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
  },
  progressLabelLight: {
    color: colors.text.tertiary,
  },
  progressSegmentLight: {
    backgroundColor: colors.border.default,
  },

  // ── Scroll ─────────────────────────────────────────────────
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenPadding,
  },
  stepContent: {
    paddingTop: spacing.sm,
  },

  // ── Welcome (full navy bg) ────────────────────────────────
  welcomeContainer: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  welcomeIconCircle: {
    width: 88,
    height: 88,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  welcomeTitle: {
    ...typography.display,
    color: colors.white,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  welcomeSubtitle: {
    ...typography.body,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: spacing.xxxl,
    paddingHorizontal: spacing.sm,
  },
  benefitsList: {
    gap: spacing.lg,
    width: '100%',
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.hero.overlayFaint,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  benefitIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.hero.overlayLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  benefitTextWrap: {
    flex: 1,
  },
  benefitLabel: {
    ...typography.label,
    color: colors.white,
    marginBottom: 2,
  },
  benefitText: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.7)',
  },

  // ── Step headers ──────────────────────────────────────────
  stepTitle: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  stepDescription: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 26,
    marginBottom: layout.sectionGap,
  },

  // ── Form ──────────────────────────────────────────────────
  formGroup: {
    marginBottom: layout.screenPadding,
  },
  fieldLabel: {
    ...typography.labelSm,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    letterSpacing: 0.2,
  },
  fieldHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
  underlineInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.border.light,
    paddingBottom: spacing.sm,
  },
  currencyInline: {
    ...typography.display,
    color: colors.text.secondary,
    marginRight: spacing.xs,
  },
  underlineField: {
    flex: 1,
    ...typography.displaySm,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  inputSuffix: {
    ...typography.body,
    color: colors.text.tertiary,
    marginLeft: spacing.xs,
  },
  textInput: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    ...typography.body,
    color: colors.text.primary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  switchLabelWrap: {
    flex: 1,
    marginRight: spacing.md,
  },

  // ── Services (2-column grid) ──────────────────────────────
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  serviceCard: {
    width: (SCREEN_WIDTH - layout.screenPadding * 2 - spacing.sm) / 2,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    gap: spacing.sm,
  },
  serviceCardActive: {
    backgroundColor: colors.accent,
  },
  serviceCardText: {
    ...typography.caption,
    color: colors.text.primary,
    textAlign: 'center',
  },
  serviceCardTextActive: {
    color: colors.white,
  },
  servicesCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: layout.screenPadding,
  },

  // ── Done step ─────────────────────────────────────────────
  doneContainer: {
    alignItems: 'center',
    paddingTop: spacing.xxxl,
  },
  doneIconCircle: {
    width: 88,
    height: 88,
    borderRadius: radii.pill,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  doneTitle: {
    ...typography.display,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  doneSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: spacing.xxxl,
    paddingHorizontal: spacing.sm,
  },
  summaryCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    width: '100%',
  },
  summaryTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border.light,
    marginVertical: spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  summaryLabel: {
    ...typography.body,
    color: colors.text.secondary,
  },
  summaryValue: {
    ...typography.label,
    color: colors.text.primary,
  },
  doneHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
  },

  // ── Bottom bar ────────────────────────────────────────────
  bottomBar: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg.screen,
  },
  bottomBarNavy: {
    backgroundColor: colors.primary,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: layout.buttonHeight,
    borderRadius: radii.md,
  },
  primaryButtonAmber: {
    backgroundColor: colors.accent,
  },
  buttonDisabled: {
    opacity: 0.3,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.white,
  },
});
