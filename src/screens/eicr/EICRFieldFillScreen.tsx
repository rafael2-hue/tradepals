import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColors } from '../../hooks/useColors';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import {
  SECTION_ORDER,
  SECTION_FIELDS,
  SECTION_LABELS,
  DYNAMIC_SECTIONS,
  BOOLEAN_FIELDS,
  NUMERIC_FIELDS,
  FieldDef,
  EICRSection,
} from '../../constants/eicr-fields';
import { EICRCertificate } from '../../types/eicr';
import { useVoiceFill } from '../../hooks/useVoiceFill';
import { ScreenContainer, ScreenHeader, IconButton } from '../../components/ui';

const ONBOARDING_KEY = 'eicr_field_fill_onboarded';

// ── Section Progress Bar ─────────────────────────────────────────────

function SectionProgressBar({
  sections,
  activeSection,
  filledSections,
}: {
  sections: EICRSection[];
  activeSection: EICRSection | null;
  filledSections: Set<string>;
}) {
  const colors = useColors();
  const progressStyles = useMemo(() => makeProgressStyles(colors), [colors]);
  return (
    <View style={progressStyles.bar}>
      {sections.map((sec, i) => {
        const isFilled = filledSections.has(sec);
        const isActive = sec === activeSection;
        return (
          <View
            key={sec}
            style={[
              progressStyles.segment,
              isFilled && progressStyles.segmentFilled,
              isActive && !isFilled && progressStyles.segmentActive,
              i === 0 && { borderTopLeftRadius: radii.xs, borderBottomLeftRadius: radii.xs },
              i === sections.length - 1 && { borderTopRightRadius: radii.xs, borderBottomRightRadius: radii.xs },
            ]}
          />
        );
      })}
    </View>
  );
}

const makeProgressStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    marginBottom: spacing.md,
    paddingHorizontal: layout.screenPadding,
  },
  segment: {
    flex: 1,
    backgroundColor: colors.border.light,
    borderRadius: 1,
  },
  segmentFilled: {
    backgroundColor: colors.status.success,
  },
  segmentActive: {
    backgroundColor: colors.accent,
  },
});

// ── Field Row ───────────────────────────────────────────────────────

const FIELD_HINTS: Record<string, string> = {
  text: 'Say the value...',
  boolean: 'Say yes or no',
  numeric: 'Say the number',
};

function FieldRow({
  field,
  value,
  isActive,
  isFilled,
  partialResult,
  isListening,
  isCleaning,
  fieldType,
  onChangeText,
  onLayout,
}: {
  field: FieldDef;
  value: string;
  isActive: boolean;
  isFilled: boolean;
  partialResult: string;
  isListening: boolean;
  isCleaning: boolean;
  fieldType: 'text' | 'boolean' | 'numeric';
  onChangeText: (text: string) => void;
  onLayout?: (y: number) => void;
}) {
  const colors = useColors();
  const fieldStyles = useMemo(() => makeFieldStyles(colors), [colors]);
  // Show raw partial while listening/cleaning, final value once done
  const displayValue = isActive && (isListening || isCleaning) && !value
    ? partialResult
    : value;
  const placeholder = isActive && isListening
    ? 'Listening...'
    : isActive && isCleaning
      ? 'Formatting...'
      : '';

  return (
    <View
      style={[fieldStyles.row, isActive && fieldStyles.rowActive]}
      onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined}
    >
      <View style={fieldStyles.statusIcon}>
        {isFilled ? (
          <Ionicons name="checkmark-circle" size={20} color={colors.status.success} />
        ) : isActive && isCleaning ? (
          // SPT-48 — status icon should not use the payment blue; blue is
          // reserved for money-moving actions, not voice state indicators.
          <Ionicons name="sparkles" size={20} color={colors.text.primary} />
        ) : isActive ? (
          <Ionicons name="mic" size={20} color={colors.text.primary} />
        ) : (
          <Ionicons name="ellipse-outline" size={20} color={colors.text.tertiary} />
        )}
      </View>
      <View style={fieldStyles.content}>
        <Text style={[fieldStyles.label, isFilled && fieldStyles.labelFilled]}>
          {field.label}
        </Text>
        {isActive && !isFilled && !isListening && !isCleaning && (
          <Text style={fieldStyles.hint}>{FIELD_HINTS[fieldType]}</Text>
        )}
        <TextInput
          style={[
            fieldStyles.input,
            isActive && fieldStyles.inputActive,
            isFilled && fieldStyles.inputFilled,
          ]}
          value={displayValue}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.accent}
          editable={true}
          multiline
          scrollEnabled={false}
          textAlignVertical="top"
        />
      </View>
    </View>
  );
}

const makeFieldStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  rowActive: {
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.md,
    borderBottomWidth: 0,
    marginBottom: 2,
  },
  statusIcon: {
    marginRight: spacing.md,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  label: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: 2,
  },
  labelFilled: {
    color: colors.text.secondary,
  },
  hint: {
    ...typography.caption,
    color: colors.accent,
    opacity: 0.7,
    marginBottom: 2,
    fontStyle: 'italic',
  },
  input: {
    ...typography.bodySm,
    color: colors.text.primary,
    paddingVertical: spacing.xs,
    paddingHorizontal: 0,
  },
  inputActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
  },
  inputFilled: {
    color: colors.text.primary,
  },
});

// ── Dynamic Section Card ────────────────────────────────────────────

function DynamicSectionCard({
  sectionKey,
  onSkip,
  onOpenAI,
}: {
  sectionKey: string;
  onSkip: () => void;
  onOpenAI: () => void;
}) {
  const colors = useColors();
  const dynamicStyles = useMemo(() => makeDynamicStyles(colors), [colors]);
  return (
    <View style={dynamicStyles.card}>
      <Ionicons name="information-circle-outline" size={32} color={colors.text.tertiary} />
      <Text style={dynamicStyles.title}>{SECTION_LABELS[sectionKey] || sectionKey}</Text>
      <Text style={dynamicStyles.desc}>
        This section requires individual entries and cannot be filled field-by-field.
      </Text>
      <View style={dynamicStyles.buttons}>
        <TouchableOpacity style={dynamicStyles.skipBtn} onPress={onSkip}>
          <Text style={dynamicStyles.skipBtnText}>Skip</Text>
        </TouchableOpacity>
        <TouchableOpacity style={dynamicStyles.aiBtn} onPress={onOpenAI}>
          <Ionicons name="chatbubble-ellipses" size={16} color={colors.white} />
          <Text style={dynamicStyles.aiBtnText}>Open AI Session</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeDynamicStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  card: {
    alignItems: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.xl,
  },
  title: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: spacing.md,
  },
  desc: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 21,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  skipBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  skipBtnText: {
    ...typography.buttonSm,
    color: colors.text.primary,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    ...shadows.sm,
  },
  aiBtnText: {
    ...typography.buttonSm,
    color: colors.white,
  },
});

// ── Onboarding Modal ────────────────────────────────────────────────

function OnboardingModal({
  visible,
  mode,
  onDismiss,
}: {
  visible: boolean;
  mode: 'voice' | 'camera';
  onDismiss: () => void;
}) {
  const colors = useColors();
  const onboardingStyles = useMemo(() => makeOnboardingStyles(colors), [colors]);
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={onboardingStyles.overlay}>
        <View style={onboardingStyles.card}>
          <Ionicons
            name={mode === 'voice' ? 'sparkles' : 'camera'}
            size={48}
            color={mode === 'voice' ? colors.payment : colors.accent}
          />
          <Text style={onboardingStyles.title}>
            {mode === 'voice' ? 'Voice Fill' : 'Camera Fill'}
          </Text>
          <Text style={onboardingStyles.body}>
            {mode === 'voice'
              ? 'Hold the mic button and speak naturally. The AI will automatically fill the right fields — talk about any section in any order. Say "skip", "skip section", "clear", or "done" to control the flow.'
              : 'Fields have been extracted from the photo. Review and edit any values before saving.'}
          </Text>
          <TouchableOpacity style={onboardingStyles.button} onPress={onDismiss}>
            <Text style={onboardingStyles.buttonText}>Got it</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeOnboardingStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: layout.screenPadding,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    width: '100%',
    ...shadows.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    marginTop: spacing.lg,
  },
  body: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 24,
  },
  button: {
    marginTop: spacing.xl,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xxxl,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radii.md,
    ...shadows.sm,
  },
  buttonText: {
    ...typography.button,
    color: colors.white,
  },
});

// ── Main Screen ─────────────────────────────────────────────────────

export default function EICRFieldFillScreen({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const {
    certificate,
    mode,
    targetSection,
    cameraResults,
  } = route.params as {
    certificate: EICRCertificate;
    mode: 'voice' | 'camera';
    targetSection?: string;
    cameraResults?: Record<string, string>;
  };

  const [showOnboarding, setShowOnboarding] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const fieldYPositions = useRef<Record<string, number>>({});
  const sectionYPositions = useRef<Record<string, number>>({});

  // Non-dynamic sections for progress display
  const staticSections = SECTION_ORDER.filter((s) => !DYNAMIC_SECTIONS.has(s));

  // Voice fill hook
  const voiceFill = useVoiceFill(certificate);

  // Auto-scroll to the active field when it changes
  useEffect(() => {
    if (mode !== 'voice' || !voiceFill.currentField) return;
    const y = fieldYPositions.current[voiceFill.currentField.field];
    if (y != null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 100), animated: true });
    }
  }, [mode, voiceFill.currentField]);

  // Camera mode: populate fieldValues from cameraResults with stagger animation
  const [cameraFieldValues, setCameraFieldValues] = useState<Record<string, string>>({});
  const [cameraAnimating, setCameraAnimating] = useState(false);

  useEffect(() => {
    if (mode === 'camera' && cameraResults) {
      setCameraAnimating(true);
      const entries = Object.entries(cameraResults);
      entries.forEach(([key, value], i) => {
        setTimeout(() => {
          setCameraFieldValues((prev) => ({ ...prev, [key]: value }));
          if (i === entries.length - 1) {
            setCameraAnimating(false);
          }
        }, 300 * (i + 1));
      });
    }
  }, []);

  // Combined field values: voice hook values + camera values
  const fieldValues = mode === 'voice' ? voiceFill.fieldValues : cameraFieldValues;
  const setFieldValue = mode === 'voice'
    ? voiceFill.setFieldValue
    : (field: string, value: string) => {
        setCameraFieldValues((prev) => ({ ...prev, [field]: value }));
      };

  // Check onboarding
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY).then((val) => {
      if (!val) setShowOnboarding(true);
    });
  }, []);

  const dismissOnboarding = () => {
    setShowOnboarding(false);
    AsyncStorage.setItem(ONBOARDING_KEY, 'true');
  };

  // Determine which sections have at least one filled field
  const filledSections = new Set<string>();
  for (const sec of staticSections) {
    const fields = SECTION_FIELDS[sec];
    if (fields?.some((f) => !!fieldValues[f.field])) {
      filledSections.add(sec);
    }
  }

  // Current active section for voice mode
  const activeSection = mode === 'voice' ? voiceFill.currentSection : (targetSection as EICRSection | undefined) ?? staticSections[0];

  // Build the header title
  const headerTitle = activeSection
    ? SECTION_LABELS[activeSection] || 'Field Fill'
    : 'Field Fill';

  // Handle Done — merge values back into certificate
  const handleDone = useCallback(() => {
    const updated: any = { ...certificate };

    for (const [key, value] of Object.entries(fieldValues)) {
      if (!value || value.trim() === '') continue;

      if (BOOLEAN_FIELDS.has(key)) {
        updated[key] = value.toLowerCase() === 'true';
      } else if (NUMERIC_FIELDS.has(key)) {
        const num = parseFloat(value);
        updated[key] = isNaN(num) ? value : num;
      } else {
        updated[key] = value;
      }
    }

    navigation.navigate('EICRSectionHub', { updatedCertificate: updated });
  }, [certificate, fieldValues, navigation]);

  // Handle back
  const handleBack = () => {
    if (mode === 'voice') {
      voiceFill.stop();
    }
    navigation.goBack();
  };

  // Voice mode: determine if we're on a dynamic section
  const isOnDynamicSection =
    mode === 'voice' &&
    voiceFill.currentSection != null &&
    DYNAMIC_SECTIONS.has(voiceFill.currentSection);

  // Determine field type for hints
  const getFieldType = (fieldName: string): 'text' | 'boolean' | 'numeric' => {
    if (BOOLEAN_FIELDS.has(fieldName)) return 'boolean';
    if (NUMERIC_FIELDS.has(fieldName)) return 'numeric';
    return 'text';
  };

  // Sections to render fields for
  const sectionsToRender = mode === 'camera' && targetSection
    ? [targetSection as EICRSection]
    : staticSections;

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']} keyboardAvoiding>
      <ScreenHeader title={headerTitle} onBack={handleBack} />

      <SectionProgressBar
        sections={staticSections}
        activeSection={activeSection ?? null}
        filledSections={filledSections}
      />

      {/* SPT-56 — dropped a nested KeyboardAvoidingView (keyboardVerticalOffset=100)
          that was compounding with ScreenContainer's outer KAV, causing the
          bottom bar buttons to float far too high above the keyboard. The
          outer ScreenContainer KAV (keyboardAvoiding on line above) handles
          lifting the whole screen; the ScrollView just needs to persist taps. */}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isOnDynamicSection ? (
            <DynamicSectionCard
              sectionKey={voiceFill.currentSection!}
              onSkip={voiceFill.skipSection}
              onOpenAI={() => {
                voiceFill.stop();
                navigation.navigate('EICRSession', { certificate });
              }}
            />
          ) : (
            sectionsToRender.map((sectionKey) => {
              if (DYNAMIC_SECTIONS.has(sectionKey)) return null;
              const fields = SECTION_FIELDS[sectionKey];
              if (!fields) return null;

              const isActiveSection =
                mode === 'voice'
                  ? voiceFill.currentSection === sectionKey
                  : true;

              return (
                <View
                  key={sectionKey}
                  style={styles.sectionBlock}
                  onLayout={(e) => {
                    sectionYPositions.current[sectionKey] = e.nativeEvent.layout.y;
                  }}
                >
                  <Text style={styles.sectionTitle}>
                    {SECTION_LABELS[sectionKey] || sectionKey}
                  </Text>
                  <View style={styles.fieldsCard}>
                    {fields.map((field, fieldIdx) => {
                      const isActiveField =
                        mode === 'voice' &&
                        isActiveSection &&
                        voiceFill.currentField?.field === field.field;
                      const value = fieldValues[field.field] ?? '';
                      const isFilled = !!value;

                      return (
                        <FieldRow
                          key={field.field}
                          field={field}
                          value={value}
                          isActive={isActiveField}
                          isFilled={isFilled}
                          partialResult={isActiveField ? voiceFill.partialResult : ''}
                          isListening={isActiveField && voiceFill.isListening}
                          isCleaning={isActiveField && voiceFill.isCleaning}
                          fieldType={getFieldType(field.field)}
                          onChangeText={(text) => setFieldValue(field.field, text)}
                          onLayout={(localY) => {
                            // Absolute Y = section block Y + ~30px section title + local Y within card
                            const sectionY = sectionYPositions.current[sectionKey] ?? 0;
                            fieldYPositions.current[field.field] = sectionY + 30 + localY;
                          }}
                        />
                      );
                    })}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Error Banner */}
      {mode === 'voice' && voiceFill.error && (
        <View style={styles.errorBanner}>
          <Ionicons name="warning" size={16} color={colors.white} />
          <Text style={styles.errorBannerText}>{voiceFill.error}</Text>
        </View>
      )}

      {/* Bottom Bar */}
      <View style={styles.bottomBar}>
        {mode === 'voice' ? (
          voiceFill.isComplete ? (
            <View style={styles.doneRow}>
              <TouchableOpacity style={styles.doneBtnFull} onPress={handleDone}>
                <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                <Text style={styles.doneBtnFullText}>Save & Return</Text>
              </TouchableOpacity>
              <IconButton onPress={() => setShowOnboarding(true)} accessibilityLabel="Help">
                <Ionicons name="help-circle" size={20} color={colors.text.primary} />
              </IconButton>
            </View>
          ) : (
            <View style={styles.holdControls}>
              {voiceFill.isListening ? (
                <>
                  <TouchableOpacity style={styles.holdSideBtn} onPress={voiceFill.nextField}>
                    <Text style={styles.holdSideBtnText}>Next</Text>
                    <Ionicons name="arrow-forward" size={14} color={colors.text.primary} />
                  </TouchableOpacity>
                  <View style={styles.holdMicWrapper}>
                    <TouchableOpacity
                      style={styles.holdMicBtnActive}
                      onPressOut={voiceFill.endHold}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="mic" size={32} color={colors.white} />
                    </TouchableOpacity>
                    <Text style={styles.holdMicActiveLabel}>Recording...</Text>
                  </View>
                  <TouchableOpacity style={styles.holdSideBtn} onPress={voiceFill.skipField}>
                    <Text style={styles.holdSideBtnText}>Skip</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity style={styles.holdSideBtn} onPress={voiceFill.skipField}>
                    <Text style={styles.holdSideBtnText}>Skip</Text>
                  </TouchableOpacity>
                  <View style={styles.holdMicWrapper}>
                    <TouchableOpacity
                      style={[styles.holdMicBtn, !voiceFill.micReady && styles.holdMicBtnDisabled]}
                      onPressIn={voiceFill.micReady ? voiceFill.startHold : undefined}
                      activeOpacity={voiceFill.micReady ? 0.7 : 1}
                      disabled={!voiceFill.micReady}
                    >
                      <Ionicons name="mic" size={32} color={voiceFill.micReady ? colors.white : colors.text.tertiary} />
                    </TouchableOpacity>
                    <Text style={styles.holdMicLabel}>
                      {voiceFill.micReady ? 'Hold to speak' : 'Mic not available'}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.holdSideBtn} onPress={() => { voiceFill.stop(); handleDone(); }}>
                    <Text style={styles.holdSideBtnText}>Done</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )
        ) : (
          <View style={styles.doneRow}>
            <TouchableOpacity
              style={[styles.doneBtnFull, cameraAnimating && { opacity: 0.5 }]}
              onPress={handleDone}
              disabled={cameraAnimating}
            >
              <Ionicons name="checkmark-circle" size={20} color={colors.white} />
              <Text style={styles.doneBtnFullText}>
                {cameraAnimating ? 'Filling fields...' : 'Save & Return'}
              </Text>
            </TouchableOpacity>
            <IconButton onPress={() => setShowOnboarding(true)} accessibilityLabel="Help">
              <Ionicons name="help-circle" size={20} color={colors.text.primary} />
            </IconButton>
          </View>
        )}
      </View>

      <OnboardingModal
        visible={showOnboarding}
        mode={mode}
        onDismiss={dismissOnboarding}
      />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  sectionBlock: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    ...typography.labelSm,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: layout.screenPadding,
    marginBottom: spacing.sm,
  },
  fieldsCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginHorizontal: layout.screenPadding,
    borderWidth: 1,
    borderColor: colors.border.default,
    overflow: 'hidden',
  },
  bottomBar: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 100,
  },
  holdControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  holdSideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    minWidth: 64,
    justifyContent: 'center',
  },
  holdSideBtnText: {
    ...typography.buttonSm,
    color: colors.text.primary,
  },
  holdMicWrapper: {
    alignItems: 'center',
  },
  // SPT-48 — hold-to-speak mic button: red (recording), no glow.
  holdMicBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.status.error,
    ...shadows.button,
  },
  holdMicLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
  holdMicBtnActive: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.status.error,
    ...shadows.button,
  },
  holdMicActiveLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.accent,
    marginTop: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    backgroundColor: colors.status.error,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.white,
    flex: 1,
  },
  holdMicBtnDisabled: {
    backgroundColor: colors.border.default,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  doneBtnFull: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    backgroundColor: colors.status.success,
    ...shadows.md,
  },
  doneBtnFullText: {
    ...typography.button,
    color: colors.white,
  },
  helpBtn: {
    width: layout.buttonHeight,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
  },
});
