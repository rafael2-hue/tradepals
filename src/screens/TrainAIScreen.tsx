import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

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

type TrainingState = {
  hourly_rate: string;
  callout_fee: string;
  deposit_type: 'fixed' | 'percentage';
  deposit_value: string;
  service_area: string;
  vat_registered: boolean;
  certifications: string;
  services_offered: Record<string, boolean>;
  custom_instructions: string;
};

export default function TrainAIScreen({ navigation }: { navigation: any }) {
  const { user, refreshTraining } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [training, setTraining] = useState<TrainingState>({
    hourly_rate: '',
    callout_fee: '',
    deposit_type: 'percentage',
    deposit_value: '50',
    service_area: '',
    vat_registered: false,
    certifications: '',
    services_offered: {},
    custom_instructions: '',
  });

  useEffect(() => {
    loadTraining();
  }, []);

  const loadTraining = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('ai_training')
      .select('*')
      .eq('electrician_id', user.id)
      .single();

    if (data) {
      setTraining({
        hourly_rate: data.hourly_rate?.toString() ?? '',
        callout_fee: data.callout_fee?.toString() ?? '',
        deposit_type: data.deposit_type ?? 'percentage',
        deposit_value: data.deposit_value?.toString() ?? '50',
        service_area: data.service_area ?? '',
        vat_registered: data.vat_registered ?? false,
        certifications: (data.certifications ?? []).join(', '),
        services_offered: data.services_offered ?? {},
        custom_instructions: data.custom_instructions ?? '',
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    const certs = training.certifications
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const hourlyRate = parseFloat(training.hourly_rate) || null;
    const calloutFee = parseFloat(training.callout_fee) || null;
    const depositValue = parseFloat(training.deposit_value) || 50;

    const { error } = await supabase
      .from('ai_training')
      .update({
        hourly_rate: hourlyRate,
        callout_fee: calloutFee,
        deposit_type: training.deposit_type,
        deposit_value: depositValue,
        service_area: training.service_area || null,
        vat_registered: training.vat_registered,
        certifications: certs,
        services_offered: training.services_offered,
        custom_instructions: training.custom_instructions || null,
      })
      .eq('electrician_id', user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Error', 'Failed to save training data. Please try again.');
      return;
    }

    await refreshTraining();
    Alert.alert('Saved', 'Your AI training has been updated.');
    navigation.goBack();
  };

  const toggleService = (service: string) => {
    setTraining((prev) => ({
      ...prev,
      services_offered: {
        ...prev.services_offered,
        [service]: !prev.services_offered[service],
      },
    }));
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.accent} />
            </TouchableOpacity>
            <Text style={styles.pageTitle}>Train Your AI</Text>
          </View>

          <Text style={styles.intro}>
            Set your pricing, deposit rules, and custom instructions. The AI
            will use these to generate accurate quotes for your customers.
          </Text>

          {/* Pricing */}
          <Text style={styles.sectionHeader}>PRICING</Text>
          <View style={styles.group}>
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>Hourly Rate</Text>
              <View style={styles.currencyInput}>
                <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
                <TextInput
                  style={styles.textInput}
                  value={training.hourly_rate}
                  onChangeText={(v) => setTraining({ ...training, hourly_rate: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 65"
                  placeholderTextColor={colors.text.tertiary}
                />
              </View>
            </View>
            <View style={styles.separator} />
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>Callout Fee</Text>
              <View style={styles.currencyInput}>
                <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
                <TextInput
                  style={styles.textInput}
                  value={training.callout_fee}
                  onChangeText={(v) => setTraining({ ...training, callout_fee: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 80"
                  placeholderTextColor={colors.text.tertiary}
                />
              </View>
            </View>
            <View style={styles.separator} />
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>VAT Registered</Text>
              <Switch
                value={training.vat_registered}
                onValueChange={(v) => setTraining({ ...training, vat_registered: v })}
                trackColor={{ false: colors.border.light, true: colors.status.success }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.border.light}
              />
            </View>
          </View>

          {/* Deposit */}
          <Text style={styles.sectionHeader}>DEPOSIT</Text>
          <View style={styles.group}>
            <View style={styles.depositTypeRow}>
              <TouchableOpacity
                style={[
                  styles.depositOption,
                  training.deposit_type === 'percentage' && styles.depositOptionActive,
                ]}
                onPress={() => setTraining({ ...training, deposit_type: 'percentage' })}
              >
                <Text
                  style={[
                    styles.depositOptionText,
                    training.deposit_type === 'percentage' && styles.depositOptionTextActive,
                  ]}
                >
                  Percentage
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.depositOption,
                  training.deposit_type === 'fixed' && styles.depositOptionActive,
                ]}
                onPress={() => setTraining({ ...training, deposit_type: 'fixed' })}
              >
                <Text
                  style={[
                    styles.depositOptionText,
                    training.deposit_type === 'fixed' && styles.depositOptionTextActive,
                  ]}
                >
                  Fixed Amount
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.separator} />
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>
                {training.deposit_type === 'percentage' ? 'Deposit %' : 'Deposit Amount'}
              </Text>
              <View style={styles.currencyInput}>
                {training.deposit_type === 'fixed' && (
                  <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
                )}
                <TextInput
                  style={styles.textInput}
                  value={training.deposit_value}
                  onChangeText={(v) => setTraining({ ...training, deposit_value: v })}
                  keyboardType="decimal-pad"
                  placeholder={training.deposit_type === 'percentage' ? 'e.g. 50' : 'e.g. 100'}
                  placeholderTextColor={colors.text.tertiary}
                />
                {training.deposit_type === 'percentage' && (
                  <Text style={styles.currencySymbol}>%</Text>
                )}
              </View>
            </View>
          </View>
          <Text style={styles.footnote}>
            {training.deposit_type === 'percentage'
              ? 'Percentage of the quoted low estimate charged as deposit.'
              : 'Fixed amount charged as deposit, capped at the quote total.'}
          </Text>

          {/* Service Area */}
          <Text style={styles.sectionHeader}>SERVICE AREA</Text>
          <View style={styles.group}>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.fullTextInput}
                value={training.service_area}
                onChangeText={(v) => setTraining({ ...training, service_area: v })}
                placeholder="e.g. London, Surrey, Kent"
                placeholderTextColor={colors.text.tertiary}
              />
            </View>
          </View>

          {/* Services Offered */}
          <Text style={styles.sectionHeader}>SERVICES OFFERED</Text>
          <View style={styles.group}>
            {SERVICE_CATEGORIES.map((service, i) => (
              <React.Fragment key={service}>
                {i > 0 && <View style={styles.separator} />}
                <TouchableOpacity
                  style={styles.serviceRow}
                  onPress={() => toggleService(service)}
                >
                  <Text style={styles.serviceLabel}>{service}</Text>
                  <Ionicons
                    name={training.services_offered[service] ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={training.services_offered[service] ? colors.status.success : colors.border.separator}
                  />
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>
          <Text style={styles.footnote}>
            The AI will only quote for services you've enabled.
          </Text>

          {/* Certifications */}
          <Text style={styles.sectionHeader}>CERTIFICATIONS</Text>
          <View style={styles.group}>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.fullTextInput}
                value={training.certifications}
                onChangeText={(v) => setTraining({ ...training, certifications: v })}
                placeholder="e.g. NICEIC, Part P, 18th Edition"
                placeholderTextColor={colors.text.tertiary}
              />
            </View>
          </View>
          <Text style={styles.footnote}>Separate with commas.</Text>

          {/* Custom Instructions */}
          <Text style={styles.sectionHeader}>CUSTOM RULES</Text>
          <View style={styles.group}>
            <TextInput
              style={styles.multilineInput}
              value={training.custom_instructions}
              onChangeText={(v) => setTraining({ ...training, custom_instructions: v })}
              placeholder={
                'Write any custom rules for the AI:\n\n' +
                'Examples:\n' +
                '- IF the job is a full rewire, minimum quote is £3,000\n' +
                '- IF the fuse board is pre-2008, recommend a replacement\n' +
                '- Always add a 15% contingency for commercial jobs\n' +
                '- Never quote for gas work'
              }
              placeholderTextColor={colors.text.tertiary}
              multiline
              textAlignVertical="top"
            />
          </View>
          <Text style={styles.footnote}>
            These instructions override the AI's default behaviour for your
            quotes. Be as specific as you like.
          </Text>

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveButton, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Training'}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.grouped,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.grouped,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 8,
  },
  backButton: {
    justifyContent: 'center',
    marginRight: 2,
  },
  pageTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.accent,
  },
  intro: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  group: {
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: 20,
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    minHeight: 44,
  },
  inputLabel: {
    fontSize: 17,
    color: colors.text.primary,
    flex: 1,
  },
  currencyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.grouped,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  currencySymbol: {
    fontSize: 17,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  textInput: {
    fontSize: 17,
    color: colors.text.primary,
    minWidth: 60,
    textAlign: 'right',
    paddingVertical: 0,
  },
  fullTextInput: {
    fontSize: 17,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  multilineInput: {
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
    paddingHorizontal: 20,
    paddingVertical: 14,
    minHeight: 160,
  },
  footnote: {
    fontSize: 13,
    color: colors.text.secondary,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  depositTypeRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
  },
  depositOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.bg.grouped,
    alignItems: 'center',
  },
  depositOptionActive: {
    backgroundColor: colors.accent,
  },
  depositOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  depositOptionTextActive: {
    color: colors.white,
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    minHeight: 44,
  },
  serviceLabel: {
    fontSize: 17,
    color: colors.text.primary,
    flex: 1,
  },
  saveButton: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 32,
  },
  saveButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.white,
  },
});
