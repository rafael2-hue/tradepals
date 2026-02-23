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

const TOTAL_STEPS = 5;

type OnboardingState = {
  hourly_rate: string;
  callout_fee: string;
  vat_registered: boolean;
  deposit_type: 'fixed' | 'percentage';
  deposit_value: string;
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
    deposit_type: 'percentage',
    deposit_value: '50',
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
    const depositValue = parseFloat(data.deposit_value) || 50;

    const { error } = await supabase
      .from('ai_training')
      .update({
        hourly_rate: hourlyRate,
        callout_fee: calloutFee,
        vat_registered: data.vat_registered,
        deposit_type: data.deposit_type,
        deposit_value: depositValue,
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
      case 0: return true; // welcome
      case 1: return !!data.hourly_rate.trim(); // pricing — need at least hourly rate
      case 2: return !!data.deposit_value.trim(); // deposit
      case 3: return selectedServicesCount > 0; // services — at least 1
      case 4: return true; // done
      default: return true;
    }
  };

  const renderProgressBar = () => (
    <View style={styles.progressContainer}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.progressSegment,
            i <= step && styles.progressSegmentFilled,
          ]}
        />
      ))}
    </View>
  );

  const renderStepIndicator = () => (
    <View style={styles.stepIndicatorWrap}>
      <Text style={styles.stepIndicatorText}>
        {step + 1} of {TOTAL_STEPS}
      </Text>
    </View>
  );

  const renderWelcome = () => (
    <View style={styles.stepContent}>
      <View style={styles.welcomeSpacerTop} />

      <View style={styles.iconCircle}>
        <Ionicons name="flash" size={36} color={colors.primary} />
      </View>

      <Text style={styles.heroTitle}>Let's set up{'\n'}your AI</Text>
      <Text style={styles.heroSubtitle}>
        We'll walk you through a few quick steps to configure your AI quoting assistant. This takes about 2 minutes.
      </Text>

      <View style={styles.benefitsList}>
        {[
          { icon: 'cash-outline' as const, label: 'Pricing', text: 'Set your rates' },
          { icon: 'shield-checkmark-outline' as const, label: 'Deposits', text: 'Configure requirements' },
          { icon: 'construct-outline' as const, label: 'Services', text: 'Choose what you offer' },
        ].map((item, i) => (
          <View key={i} style={styles.benefitRow}>
            <View style={styles.benefitIcon}>
              <Ionicons name={item.icon} size={20} color={colors.primary} />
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
      <Text style={styles.overlineLabel}>STEP 2</Text>
      <Text style={styles.stepTitle}>Your pricing</Text>
      <Text style={styles.stepDescription}>
        Set your base rates. The AI uses these to calculate accurate quotes for your customers.
      </Text>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Hourly Rate</Text>
        <View style={styles.inputRow}>
          <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          <TextInput
            style={styles.inputField}
            value={data.hourly_rate}
            onChangeText={(v) => setData({ ...data, hourly_rate: v })}
            keyboardType="decimal-pad"
            placeholder="e.g. 65"
            placeholderTextColor={colors.text.tertiary}
            autoFocus
          />
          <Text style={styles.inputSuffix}>/ hour</Text>
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Callout Fee</Text>
        <View style={styles.inputRow}>
          <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          <TextInput
            style={styles.inputField}
            value={data.callout_fee}
            onChangeText={(v) => setData({ ...data, callout_fee: v })}
            keyboardType="decimal-pad"
            placeholder="e.g. 80"
            placeholderTextColor={colors.text.tertiary}
          />
        </View>
        <Text style={styles.fieldHint}>Optional -- charged for attending site</Text>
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
            trackColor={{ false: colors.border.default, true: colors.primary }}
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
        <Text style={styles.fieldHint}>Optional -- helps the AI give location context</Text>
      </View>
    </View>
  );

  const renderDeposit = () => (
    <View style={styles.stepContent}>
      <Text style={styles.overlineLabel}>STEP 3</Text>
      <Text style={styles.stepTitle}>Deposit settings</Text>
      <Text style={styles.stepDescription}>
        How much should customers pay upfront to secure their booking?
      </Text>

      <View style={styles.depositToggle}>
        <TouchableOpacity
          style={[
            styles.depositOption,
            data.deposit_type === 'percentage' && styles.depositOptionActive,
          ]}
          onPress={() => setData({ ...data, deposit_type: 'percentage' })}
          activeOpacity={0.7}
        >
          <Ionicons
            name="pie-chart-outline"
            size={18}
            color={data.deposit_type === 'percentage' ? colors.white : colors.text.secondary}
          />
          <Text
            style={[
              styles.depositOptionText,
              data.deposit_type === 'percentage' && styles.depositOptionTextActive,
            ]}
          >
            Percentage
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.depositOption,
            data.deposit_type === 'fixed' && styles.depositOptionActive,
          ]}
          onPress={() => setData({ ...data, deposit_type: 'fixed' })}
          activeOpacity={0.7}
        >
          <Ionicons
            name="cash-outline"
            size={18}
            color={data.deposit_type === 'fixed' ? colors.white : colors.text.secondary}
          />
          <Text
            style={[
              styles.depositOptionText,
              data.deposit_type === 'fixed' && styles.depositOptionTextActive,
            ]}
          >
            Fixed Amount
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>
          {data.deposit_type === 'percentage' ? 'Deposit Percentage' : 'Deposit Amount'}
        </Text>
        <View style={styles.inputRow}>
          {data.deposit_type === 'fixed' && (
            <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          )}
          <TextInput
            style={styles.inputField}
            value={data.deposit_value}
            onChangeText={(v) => setData({ ...data, deposit_value: v })}
            keyboardType="decimal-pad"
            placeholder={data.deposit_type === 'percentage' ? '50' : '100'}
            placeholderTextColor={colors.text.tertiary}
          />
          {data.deposit_type === 'percentage' && (
            <Text style={styles.inputSuffix}>%</Text>
          )}
        </View>
        <Text style={styles.fieldHint}>
          {data.deposit_type === 'percentage'
            ? 'Percentage of the quoted amount charged as deposit'
            : 'Fixed amount charged as deposit, capped at quote total'}
        </Text>
      </View>

      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={18} color={colors.text.secondary} />
        <Text style={styles.infoBoxText}>
          {data.deposit_type === 'percentage'
            ? `For a \u00A3500 quote, your customer would pay \u00A3${Math.round(500 * (parseFloat(data.deposit_value) || 50) / 100)} deposit`
            : `Your customer would pay \u00A3${parseFloat(data.deposit_value) || 100} deposit on each job`}
        </Text>
      </View>
    </View>
  );

  const renderServices = () => (
    <View style={styles.stepContent}>
      <Text style={styles.overlineLabel}>STEP 4</Text>
      <Text style={styles.stepTitle}>Services you offer</Text>
      <Text style={styles.stepDescription}>
        Select the services you provide. The AI will only quote for these.
      </Text>

      <View style={styles.servicesGrid}>
        {SERVICE_CATEGORIES.map((service) => {
          const active = !!data.services_offered[service];
          return (
            <TouchableOpacity
              key={service}
              style={[styles.serviceChip, active && styles.serviceChipActive]}
              onPress={() => toggleService(service)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={active ? 'checkmark-circle' : 'add-circle-outline'}
                size={16}
                color={active ? colors.white : colors.text.tertiary}
              />
              <Text
                style={[styles.serviceChipText, active && styles.serviceChipTextActive]}
                numberOfLines={1}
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
    <View style={styles.stepContent}>
      <View style={styles.welcomeSpacerTop} />

      <View style={styles.doneIconCircle}>
        <Ionicons name="checkmark" size={36} color={colors.white} />
      </View>

      <Text style={styles.heroTitle}>You're all set</Text>
      <Text style={styles.heroSubtitle}>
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
          <Text style={styles.summaryLabel}>Deposit</Text>
          <Text style={styles.summaryValue}>
            {data.deposit_type === 'percentage'
              ? `${data.deposit_value || '50'}%`
              : `\u00A3${data.deposit_value || '100'}`}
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
      case 2: return renderDeposit();
      case 3: return renderServices();
      case 4: return renderDone();
      default: return null;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {step > 0 && step < TOTAL_STEPS - 1 ? (
              <TouchableOpacity onPress={handleBack} style={styles.headerBackButton} activeOpacity={0.6}>
                <Ionicons name="arrow-back" size={22} color={colors.primary} />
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
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerAction} />
            )}
          </View>
          {renderProgressBar()}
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
        <View style={styles.bottomBar}>
          {step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity
              style={[styles.primaryButton, !canProceed() && styles.buttonDisabled]}
              onPress={handleNext}
              disabled={!canProceed()}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>
                {step === 0 ? "Let's go" : 'Continue'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryButton, saving && { opacity: 0.5 }]}
              onPress={handleFinish}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.primaryButtonText}>Start Quoting</Text>
                  <Ionicons name="arrow-forward" size={18} color={colors.white} />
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
  // ── Layout ──────────────────────────────────────────────
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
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
  headerAction: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  signOutText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
  },
  skipText: {
    ...typography.label,
    color: colors.text.secondary,
  },

  // ── Progress ────────────────────────────────────────────
  progressContainer: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  progressSegment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.border.light,
  },
  progressSegmentFilled: {
    backgroundColor: colors.primary,
  },

  // ── Scroll ──────────────────────────────────────────────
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

  // ── Welcome / Done hero ─────────────────────────────────
  welcomeSpacerTop: {
    height: spacing.xl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xxl,
  },
  doneIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xxl,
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
    lineHeight: 26,
    marginBottom: spacing.xxxl,
    paddingHorizontal: spacing.sm,
  },

  // ── Welcome benefits ────────────────────────────────────
  benefitsList: {
    gap: spacing.lg,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  benefitIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  benefitTextWrap: {
    flex: 1,
  },
  benefitLabel: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  benefitText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },

  // ── Step headers ────────────────────────────────────────
  overlineLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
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
  stepIndicatorWrap: {
    alignSelf: 'center',
  },
  stepIndicatorText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },

  // ── Form ────────────────────────────────────────────────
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
  },
  currencySymbol: {
    ...typography.h2,
    color: colors.text.secondary,
    marginRight: spacing.xs,
  },
  inputField: {
    flex: 1,
    ...typography.h3,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  inputSuffix: {
    ...typography.bodySm,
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

  // ── Deposit ─────────────────────────────────────────────
  depositToggle: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: layout.sectionGap,
  },
  depositOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: layout.inputHeight,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
  },
  depositOptionActive: {
    backgroundColor: colors.primary,
  },
  depositOptionText: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  depositOptionTextActive: {
    color: colors.white,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    marginTop: spacing.xs,
  },
  infoBoxText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 21,
  },

  // ── Services ────────────────────────────────────────────
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.input,
  },
  serviceChipActive: {
    backgroundColor: colors.primary,
  },
  serviceChipText: {
    ...typography.bodySm,
    color: colors.text.primary,
  },
  serviceChipTextActive: {
    color: colors.white,
  },
  servicesCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: layout.screenPadding,
  },

  // ── Summary card ────────────────────────────────────────
  summaryCard: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
  },
  summaryTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border.default,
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

  // ── Bottom bar ──────────────────────────────────────────
  bottomBar: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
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
  buttonDisabled: {
    opacity: 0.3,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.white,
  },
});
