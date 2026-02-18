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

  const renderProgressDots = () => (
    <View style={styles.progressContainer}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.progressDot,
            i === step && styles.progressDotActive,
            i < step && styles.progressDotCompleted,
          ]}
        />
      ))}
    </View>
  );

  const renderWelcome = () => (
    <View style={styles.stepContent}>
      <View style={styles.iconCircle}>
        <Ionicons name="flash" size={40} color={colors.accent} />
      </View>
      <Text style={styles.stepTitle}>Let's set up your AI</Text>
      <Text style={styles.stepDescription}>
        We'll walk you through a few quick steps to configure your AI quoting assistant.
        This takes about 2 minutes.
      </Text>
      <View style={styles.benefitsList}>
        {[
          { icon: 'cash-outline' as const, text: 'Set your pricing and rates' },
          { icon: 'shield-checkmark-outline' as const, text: 'Configure deposit requirements' },
          { icon: 'construct-outline' as const, text: 'Choose which services you offer' },
        ].map((item, i) => (
          <View key={i} style={styles.benefitRow}>
            <View style={styles.benefitIcon}>
              <Ionicons name={item.icon} size={20} color={colors.accent} />
            </View>
            <Text style={styles.benefitText}>{item.text}</Text>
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
        <View style={styles.currencyInputRow}>
          <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          <TextInput
            style={styles.currencyInput}
            value={data.hourly_rate}
            onChangeText={(v) => setData({ ...data, hourly_rate: v })}
            keyboardType="decimal-pad"
            placeholder="e.g. 65"
            placeholderTextColor={colors.text.tertiary}
            autoFocus
          />
          <Text style={styles.perHour}>/ hour</Text>
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Callout Fee</Text>
        <View style={styles.currencyInputRow}>
          <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          <TextInput
            style={styles.currencyInput}
            value={data.callout_fee}
            onChangeText={(v) => setData({ ...data, callout_fee: v })}
            keyboardType="decimal-pad"
            placeholder="e.g. 80"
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
            trackColor={{ false: colors.border.light, true: colors.status.success }}
            thumbColor={colors.white}
            ios_backgroundColor={colors.border.light}
          />
        </View>
      </View>

      <View style={styles.formGroup}>
        <Text style={styles.fieldLabel}>Service Area</Text>
        <TextInput
          style={styles.textInputFull}
          value={data.service_area}
          onChangeText={(v) => setData({ ...data, service_area: v })}
          placeholder="e.g. London, Surrey, Kent"
          placeholderTextColor={colors.text.tertiary}
        />
        <Text style={styles.fieldHint}>Optional — helps the AI give location context</Text>
      </View>
    </View>
  );

  const renderDeposit = () => (
    <View style={styles.stepContent}>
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
        >
          <Ionicons
            name="pie-chart-outline"
            size={20}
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
        >
          <Ionicons
            name="cash-outline"
            size={20}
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
        <View style={styles.currencyInputRow}>
          {data.deposit_type === 'fixed' && (
            <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
          )}
          <TextInput
            style={styles.currencyInput}
            value={data.deposit_value}
            onChangeText={(v) => setData({ ...data, deposit_value: v })}
            keyboardType="decimal-pad"
            placeholder={data.deposit_type === 'percentage' ? '50' : '100'}
            placeholderTextColor={colors.text.tertiary}
          />
          {data.deposit_type === 'percentage' && (
            <Text style={styles.percentSymbol}>%</Text>
          )}
        </View>
        <Text style={styles.fieldHint}>
          {data.deposit_type === 'percentage'
            ? 'Percentage of the quoted amount charged as deposit'
            : 'Fixed amount charged as deposit, capped at quote total'}
        </Text>
      </View>

      <View style={styles.exampleBox}>
        <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
        <Text style={styles.exampleText}>
          {data.deposit_type === 'percentage'
            ? `For a £500 quote, your customer would pay £${Math.round(500 * (parseFloat(data.deposit_value) || 50) / 100)} deposit`
            : `Your customer would pay £${parseFloat(data.deposit_value) || 100} deposit on each job`}
        </Text>
      </View>
    </View>
  );

  const renderServices = () => (
    <View style={styles.stepContent}>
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
            >
              <Ionicons
                name={active ? 'checkmark-circle' : 'add-circle-outline'}
                size={18}
                color={active ? colors.white : colors.text.secondary}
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
      <View style={styles.iconCircle}>
        <Ionicons name="checkmark-done" size={40} color={colors.status.success} />
      </View>
      <Text style={styles.stepTitle}>You're all set!</Text>
      <Text style={styles.stepDescription}>
        Your AI assistant is ready to start generating quotes for{' '}
        {electrician?.business_name || 'your business'}.
      </Text>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Quick summary</Text>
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
        You can fine-tune everything later in Settings → Train Your AI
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
          {step > 0 && step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity onPress={handleBack} style={styles.headerButton}>
              <Ionicons name="arrow-back" size={22} color={colors.accent} />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerButton} />
          )}
          {renderProgressDots()}
          {step === 0 ? (
            <TouchableOpacity onPress={signOut} style={styles.headerButton}>
              <Text style={styles.signOutText}>Sign out</Text>
            </TouchableOpacity>
          ) : step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity
              onPress={() => animateTransition(TOTAL_STEPS - 1)}
              style={styles.headerButton}
            >
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.headerButton} />
          )}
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
              style={[styles.nextButton, !canProceed() && styles.nextButtonDisabled]}
              onPress={handleNext}
              disabled={!canProceed()}
            >
              <Text style={styles.nextButtonText}>
                {step === 0 ? "Let's go" : 'Continue'}
              </Text>
              <Ionicons name="arrow-forward" size={20} color={colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.nextButton, styles.finishButton, saving && { opacity: 0.6 }]}
              onPress={handleFinish}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.nextButtonText}>Start Quoting</Text>
                  <Ionicons name="rocket-outline" size={20} color={colors.white} />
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
    backgroundColor: colors.bg.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerButton: {
    minWidth: 60,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 14,
    color: colors.text.tertiary,
  },
  skipText: {
    fontSize: 14,
    color: colors.accent,
    fontWeight: '500',
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border.light,
  },
  progressDotActive: {
    backgroundColor: colors.accent,
    width: 24,
  },
  progressDotCompleted: {
    backgroundColor: colors.accent,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  stepContent: {
    paddingTop: 16,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${colors.accent}12`,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  stepDescription: {
    fontSize: 16,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 28,
  },
  benefitsList: {
    marginTop: 8,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  benefitIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: `${colors.accent}10`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  benefitText: {
    fontSize: 16,
    color: colors.text.primary,
    fontWeight: '500',
    flex: 1,
  },
  // Form styles
  formGroup: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 8,
  },
  fieldHint: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 6,
  },
  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.secondary,
    marginRight: 4,
  },
  currencyInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.primary,
    paddingVertical: 0,
  },
  perHour: {
    fontSize: 15,
    color: colors.text.secondary,
  },
  percentSymbol: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.secondary,
    marginLeft: 4,
  },
  textInputFull: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: colors.text.primary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  switchLabelWrap: {
    flex: 1,
    marginRight: 12,
  },
  // Deposit styles
  depositToggle: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  depositOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.bg.grouped,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  depositOptionActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  depositOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  depositOptionTextActive: {
    color: colors.white,
  },
  exampleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: `${colors.accent}08`,
    borderRadius: 12,
    marginTop: 8,
  },
  exampleText: {
    fontSize: 14,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 20,
  },
  // Services styles
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.bg.grouped,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  serviceChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  serviceChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text.primary,
  },
  serviceChipTextActive: {
    color: colors.white,
  },
  servicesCount: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: '500',
  },
  // Done step
  summaryCard: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  summaryLabel: {
    fontSize: 15,
    color: colors.text.secondary,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
  },
  doneHint: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Bottom bar
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  nextButton: {
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  nextButtonDisabled: {
    opacity: 0.4,
  },
  nextButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.white,
  },
  finishButton: {
    backgroundColor: colors.status.success,
  },
});
