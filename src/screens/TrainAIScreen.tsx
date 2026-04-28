import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Platform,
  PanResponder,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer, ScreenHeader, Button, Divider, SettingsGroup, SettingsRow, SectionHeader, Card, AddressAutocomplete } from '../components/ui';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useKeyboard } from '../hooks/useKeyboardVisible';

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

const SUPPLIER_OPTIONS = ['Screwfix', 'Toolstation', 'Google Shopping'];

type TrainingState = {
  hourly_rate: string;
  service_area: string;
  vat_registered: boolean;
  certifications: string;
  services_offered: Record<string, boolean>;
  custom_instructions: string;
  pricing_adjustment: number;
  preferred_supplier: string;
};

export default function TrainAIScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, refreshTraining } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [training, setTraining] = useState<TrainingState>({
    hourly_rate: '',
    service_area: '',
    vat_registered: false,
    certifications: '',
    services_offered: {},
    custom_instructions: '',
    pricing_adjustment: 0,
    preferred_supplier: '',
  });

  // Track the initial state for dirty detection
  const initialTraining = useRef<TrainingState | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    loadTraining();
  }, []);

  // Dirty check: compare current training to initial
  useEffect(() => {
    if (!initialTraining.current) return;
    const changed = JSON.stringify(training) !== JSON.stringify(initialTraining.current);
    setIsDirty(changed);
  }, [training]);

  const loadTraining = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('ai_training')
      .select('*')
      .eq('electrician_id', user.id)
      .single();

    if (data) {
      const loaded: TrainingState = {
        hourly_rate: data.hourly_rate?.toString() ?? '',
        service_area: data.service_area ?? '',
        vat_registered: data.vat_registered ?? false,
        certifications: (data.certifications ?? []).join(', '),
        services_offered: data.services_offered ?? {},
        custom_instructions: data.custom_instructions ?? '',
        pricing_adjustment: data.pricing_adjustment ?? 0,
        preferred_supplier: data.preferred_supplier ?? '',
      };
      setTraining(loaded);
      initialTraining.current = loaded;
    } else {
      initialTraining.current = { ...training };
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

    const { error } = await supabase
      .from('ai_training')
      .update({
        hourly_rate: hourlyRate,
        service_area: training.service_area || null,
        vat_registered: training.vat_registered,
        certifications: certs,
        services_offered: training.services_offered,
        custom_instructions: training.custom_instructions || null,
        pricing_adjustment: training.pricing_adjustment,
        preferred_supplier: training.preferred_supplier || null,
      })
      .eq('electrician_id', user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Error', 'Failed to save training data. Please try again.');
      return;
    }

    await refreshTraining();
    // SPT-147 — gate goBack on the alert's OK button. Calling goBack
    // immediately after Alert.alert raced the screen unmount against
    // the alert render and made the success alert flash invisibly /
    // not appear at all on some devices, making Save feel like a no-op.
    Alert.alert('Saved', 'Your AI training has been updated.', [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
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
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Train Your AI" onBack={() => navigation.goBack()} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <Text style={styles.intro}>
            Set your pricing and custom instructions. The AI will use these to generate accurate quotes for your customers.
          </Text>

          {/* Pricing — iOS-style SettingsGroup rows */}
          <SectionHeader
            title="PRICING"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <SettingsGroup>
            <View style={styles.settingsInputRow}>
              <Text style={styles.settingsInputLabel}>Hourly Rate</Text>
              <View style={styles.currencyInputWrap}>
                <Text style={styles.currencySymbol}>{'\u00A3'}</Text>
                <TextInput
                  style={styles.currencyTextInput}
                  value={training.hourly_rate}
                  onChangeText={(v) => setTraining({ ...training, hourly_rate: v })}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 65"
                  placeholderTextColor={colors.text.tertiary}
                />
              </View>
            </View>
            <Divider inset />
            <SettingsRow
              label="VAT Registered"
              switchValue={training.vat_registered}
              onSwitchChange={(v) => setTraining({ ...training, vat_registered: v })}
              showChevron={false}
              separator={false}
            />
          </SettingsGroup>

          {/* Pricing Adjustment Slider */}
          <SectionHeader
            title="PRICING ADJUSTMENT"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <SettingsGroup>
            <View style={styles.sliderRow}>
              <View style={styles.sliderLabelRow}>
                <Text style={styles.sliderLabel}>Adjust AI Prices</Text>
                <View style={styles.currencyInputWrap}>
                  <TextInput
                    style={styles.currencyTextInput}
                    value={`${training.pricing_adjustment > 0 ? '+' : ''}${training.pricing_adjustment}`}
                    onChangeText={(v) => {
                      const num = parseInt(v.replace(/[^0-9-+]/g, ''), 10);
                      if (!isNaN(num)) {
                        setTraining({ ...training, pricing_adjustment: Math.max(-20, Math.min(20, num)) });
                      } else if (v === '' || v === '-' || v === '+') {
                        setTraining({ ...training, pricing_adjustment: 0 });
                      }
                    }}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                  />
                  <Text style={styles.currencySymbol}>%</Text>
                </View>
              </View>
              <View style={styles.sliderTrack}>
                <View style={[styles.sliderFill, { width: `${((training.pricing_adjustment + 20) / 40) * 100}%` }]} />
                <View
                  style={[styles.sliderThumb, { left: `${((training.pricing_adjustment + 20) / 40) * 100}%` }]}
                  {...PanResponder.create({
                    onStartShouldSetPanResponder: () => true,
                    onMoveShouldSetPanResponder: () => true,
                    onPanResponderMove: (_, gestureState) => {
                      const trackWidth = 280;
                      const pct = Math.max(0, Math.min(1, (gestureState.moveX - 70) / trackWidth));
                      const val = Math.round(pct * 40 - 20);
                      setTraining({ ...training, pricing_adjustment: val });
                    },
                  }).panHandlers}
                />
              </View>
              <View style={styles.sliderLabelsRow}>
                <Text style={styles.sliderMinMax}>-20% cheaper</Text>
                <Text style={styles.sliderMinMax}>+20% higher</Text>
              </View>
            </View>
          </SettingsGroup>
          <Text style={styles.footnote}>
            Shift all AI-generated prices up or down. Use this if quotes feel too high or too low for your area.
          </Text>

          {/* Service Area */}
          <SectionHeader
            title="SERVICE AREA"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <SettingsGroup>
            <View style={styles.settingsInputRow}>
              {/* SPT-120 — same autocomplete picker as the customer
                  Manual Quote flow. Service area is a region rather
                  than a single property, but Nominatim handles
                  city/county/postcode-area queries fine ("London",
                  "Greater Manchester", "SW1"). Coords are dropped
                  here — service_area persists as a text label only. */}
              <AddressAutocomplete
                value={training.service_area}
                onChange={({ address }) => setTraining({ ...training, service_area: address })}
                placeholder="e.g. London, Surrey, Kent"
                textInputStyle={styles.fullWidthInput}
              />
            </View>
          </SettingsGroup>

          {/* Services Offered — 2-column card grid */}
          <SectionHeader
            title="SERVICES OFFERED"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <View style={styles.serviceGrid}>
            {SERVICE_CATEGORIES.map((service) => {
              const isActive = !!training.services_offered[service];
              return (
                <TouchableOpacity
                  key={service}
                  style={[styles.serviceCard, isActive && styles.serviceCardActive]}
                  onPress={() => toggleService(service)}
                  activeOpacity={0.6}
                >
                  <View style={[styles.serviceCheckCircle, isActive && styles.serviceCheckCircleActive]}>
                    {isActive && (
                      <Ionicons name="checkmark" size={14} color={colors.white} />
                    )}
                  </View>
                  <Text
                    style={[styles.serviceCardLabel, isActive && styles.serviceCardLabelActive]}
                    numberOfLines={2}
                  >
                    {service}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.footnote}>
            The AI will only quote for services you've enabled.
          </Text>

          {/* Certifications */}
          <SectionHeader
            title="CERTIFICATIONS"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <SettingsGroup>
            <View style={styles.settingsInputRow}>
              <TextInput
                style={styles.fullWidthInput}
                value={training.certifications}
                onChangeText={(v) => setTraining({ ...training, certifications: v })}
                placeholder="e.g. NICEIC, Part P, 18th Edition"
                placeholderTextColor={colors.text.tertiary}
              />
            </View>
          </SettingsGroup>
          <Text style={styles.footnote}>Separate with commas.</Text>

          {/* Preferred Supplier */}
          <SectionHeader
            title="PREFERRED SUPPLIER"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <View style={styles.serviceGrid}>
            {SUPPLIER_OPTIONS.map((supplier) => {
              const isActive = training.preferred_supplier === supplier;
              return (
                <TouchableOpacity
                  key={supplier}
                  style={[styles.serviceCard, { minHeight: 56 }, isActive && styles.serviceCardActive]}
                  onPress={() => setTraining({ ...training, preferred_supplier: isActive ? '' : supplier })}
                  activeOpacity={0.6}
                >
                  <View style={[styles.serviceCheckCircle, isActive && styles.serviceCheckCircleActive]}>
                    {isActive && <Ionicons name="checkmark" size={14} color={colors.white} />}
                  </View>
                  <Text style={[styles.serviceCardLabel, isActive && styles.serviceCardLabelActive]}>
                    {supplier}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.footnote}>
            Your preferred supplier will be shown first when sourcing parts for a quote.
          </Text>

          {/* Custom Instructions — navy border textarea */}
          <SectionHeader
            title="CUSTOM RULES"
            style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
          />
          <View style={styles.customRulesCard}>
            <TextInput
              style={styles.multilineInput}
              value={training.custom_instructions}
              onChangeText={(v) => setTraining({ ...training, custom_instructions: v })}
              placeholder={
                'Write any custom rules for the AI:\n\n' +
                'Pricing examples:\n' +
                '- IF the job is a full rewire, minimum quote is \u00A33,000\n' +
                '- Consumer unit replacements should always be \u00A3800+\n' +
                '- Add 20% for London postcodes\n\n' +
                'General examples:\n' +
                '- IF the fuse board is pre-2008, recommend a replacement\n' +
                '- Never quote for gas work\n' +
                '- Always mention free site visit for jobs over \u00A3500'
              }
              placeholderTextColor={colors.text.tertiary}
              multiline
              textAlignVertical="top"
            />
          </View>
          <Text style={styles.footnote}>
            These instructions override the AI's default behaviour for your quotes. Be as specific as you like.
          </Text>

          {/* Bottom spacer so content isn't hidden behind sticky bar */}
          <View style={{ height: isDirty ? 200 : 100 }} />
        </ScrollView>

      {/* Save button — only visible when dirty. SPT-56: when keyboard is
          up, apply the keyboard height as bottom padding so the button
          rides flush on top of the keyboard. */}
      {isDirty && (
        <View
          style={[
            styles.floatingCard,
            keyboardUp && { paddingBottom: keyboardHeight + spacing.sm },
          ]}
        >
          <Button
            title={saving ? 'Saving...' : 'Save Changes'}
            variant="payment"
            size="lg"
            fullWidth
            onPress={handleSave}
            loading={saving}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.screen,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: layout.screenPadding,
  },
  intro: {
    ...typography.bodySm,
    color: colors.text.secondary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    lineHeight: 22,
  },

  /* iOS-style settings input rows */
  settingsInputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    minHeight: 52,
  },
  settingsInputLabel: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
  },
  currencyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 40,
  },
  currencySymbol: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  currencyTextInput: {
    ...typography.body,
    color: colors.text.primary,
    minWidth: 40,
    textAlign: 'right',
    paddingVertical: 0,
    marginLeft: spacing.xs,
    lineHeight: 20,
  },
  fullWidthInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  sliderRow: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  sliderLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sliderLabel: {
    ...typography.body,
    color: colors.text.primary,
  },
  sliderTrack: {
    height: 6,
    backgroundColor: colors.bg.input,
    borderRadius: 3,
    marginVertical: spacing.lg,
    position: 'relative',
    justifyContent: 'center',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.accent,
    borderRadius: 3,
  },
  sliderThumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.card,
    marginLeft: -14,
    top: -11,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  sliderLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderMinMax: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontSize: 11,
  },

  /* Custom rules textarea with navy border */
  customRulesCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginHorizontal: layout.screenPadding,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  multilineInput: {
    ...typography.bodySm,
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: layout.cardPadding,
    minHeight: 180,
  },
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },

  /* 2-column service card grid */
  serviceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
  },
  serviceCard: {
    width: '47.5%',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 90,
    ...shadows.sm,
  },
  serviceCardActive: {
    borderColor: colors.border.light,
    borderWidth: 1,
    backgroundColor: colors.bg.card,
  },
  serviceCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.screen,
    marginBottom: spacing.sm,
  },
  serviceCheckCircleActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  serviceCardLabel: {
    ...typography.labelSm,
    color: colors.text.primary,
    textAlign: 'center',
    lineHeight: 18,
  },
  serviceCardLabelActive: {
    color: colors.primary,
  },

  /* Floating card — uses padding instead of absolute positioning so
     it sits inside the KeyboardAvoidingView and rises above the keyboard. */
  floatingCard: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
  },
  floatingCardKeyboard: {
    paddingBottom: spacing.sm,
  },
});
