import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { EICRCertificate, CertificateType } from '../types/eicr';
import { CERTIFICATE_TYPE_INFO, CERTIFICATE_SECTIONS } from '../types/certificate';
import { saveEICRCertificate } from '../lib/eicr-storage';
import { useAuth } from '../contexts/AuthContext';
import { ScreenContainer, ScreenHeader, Button, HelpWalkthrough } from '../components/ui';
import type { HelpSlide } from '../components/ui';
import { DYNAMIC_SECTIONS, CAMERA_INSTRUCTIONS, CAMERA_ELIGIBLE_SECTIONS } from '../constants/eicr-fields';
import { extractFieldsFromPhoto } from '../lib/eicr-camera-extract';

type SectionDef = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  hasData: (cert: EICRCertificate) => boolean;
};

const SECTIONS: SectionDef[] = [
  { key: 'certificate', label: 'Certificate', icon: 'document-text', hasData: (c) => !!c.certificateNumber },
  { key: 'installation', label: 'Installation', icon: 'home', hasData: (c) => !!c.installationAddress },
  { key: 'extent', label: 'Extent & Limits', icon: 'resize', hasData: (c) => !!c.extentOfInstallation },
  { key: 'history', label: 'History', icon: 'time', hasData: (c) => !!c.estimatedAgeOfWiring },
  { key: 'client', label: 'Client', icon: 'person', hasData: (c) => !!c.clientName },
  { key: 'contractor', label: 'Contractor', icon: 'construct', hasData: (c) => !!c.contractorName },
  { key: 'supply', label: 'Supply', icon: 'flash', hasData: (c) => !!c.supplyType },
  { key: 'confirmations', label: 'Confirmations', icon: 'checkmark-circle', hasData: (c) => c.supplyPolarityConfirmed === true },
  { key: 'earthing', label: 'Earthing', icon: 'globe', hasData: (c) => !!c.earthingType },
  { key: 'consumer_unit', label: 'Consumer Unit', icon: 'grid', hasData: (c) => !!c.consumerUnitLocation },
  { key: 'main_switch', label: 'Main Switch & RCD', icon: 'toggle', hasData: (c) => !!c.mainSwitchLocation },
  { key: 'circuits', label: 'Circuits', icon: 'git-branch', hasData: (c) => c.circuits.length > 0 },
  { key: 'observations', label: 'Observations', icon: 'alert-circle', hasData: (c) => c.observations.length > 0 },
  { key: 'inspection', label: 'Inspection Schedule', icon: 'clipboard', hasData: (c) => Object.keys(c.inspectionOutcomes || {}).length > 0 },
  { key: 'declaration', label: 'Declaration', icon: 'create', hasData: (c) => !!c.inspectorName },
  { key: 'overall', label: 'Overall Assessment', icon: 'shield-checkmark', hasData: (c) => !!c.overallCondition },
];

function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createBlankCertificate(certificateType: CertificateType = 'eicr'): EICRCertificate {
  return {
    id: generateId(),
    electricianId: '',
    status: 'in_progress',
    createdAt: Date.now(),
    certificateType,
    contractorName: '',
    clientName: '',
    installationAddress: '',
    dateOfInspection: '',
    reasonForInspection: '',
    circuits: [],
    observations: [],
    inspectionOutcomes: {},
  };
}

function getSectionCount(key: string, cert: EICRCertificate): string | undefined {
  if (key === 'circuits') return `${cert.circuits.length}`;
  if (key === 'observations') return `${cert.observations.length}`;
  return undefined;
}

// ── Circular Progress Ring ──────────────────────────────────────────

function ProgressRing({ completed, total }: { completed: number; total: number }) {
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  // We use a borderWidth trick to simulate a ring
  const ringSize = 120;
  const borderW = 8;

  return (
    <View style={progressStyles.wrapper}>
      {/* Background ring */}
      <View
        style={[
          progressStyles.ring,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderWidth: borderW,
            borderColor: colors.border.light,
          },
        ]}
      >
        {/* Inner content */}
        <View style={progressStyles.innerContent}>
          <Text style={progressStyles.percentText}>{percentage}%</Text>
          <Text style={progressStyles.countText}>
            {completed}/{total}
          </Text>
        </View>
      </View>
      {/* Progress arc overlay — top-left quadrant coloring trick */}
      {percentage > 0 && (
        <View
          style={[
            progressStyles.progressOverlay,
            {
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              borderWidth: borderW,
              borderColor: 'transparent',
              borderTopColor: colors.status.success,
              borderRightColor: percentage > 25 ? colors.status.success : 'transparent',
              borderBottomColor: percentage > 50 ? colors.status.success : 'transparent',
              borderLeftColor: percentage > 75 ? colors.status.success : 'transparent',
              transform: [{ rotate: '-45deg' }],
            },
          ]}
        />
      )}
      <Text style={progressStyles.label}>sections complete</Text>
    </View>
  );
}

const progressStyles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  ring: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerContent: {
    alignItems: 'center',
  },
  percentText: {
    ...typography.h1,
    color: colors.text.primary,
  },
  countText: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  progressOverlay: {
    position: 'absolute',
    top: 0,
  },
  label: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
});

const EICR_HUB_HELP_KEY = 'eicr_hub_help_onboarded';

const EICR_HELP_SLIDES: HelpSlide[] = [
  {
    icon: 'mic',
    title: 'Voice Fill',
    subtitle: 'Hold to talk and describe the installation naturally. The AI fills the right fields automatically — speak about any section in any order.',
  },
  {
    icon: 'camera',
    title: 'Camera Scan',
    subtitle: 'Take a photo of existing paperwork or labels. The AI extracts field values and populates the form for you to review.',
  },
  {
    icon: 'list',
    title: 'Section Checklist',
    subtitle: 'Tap any section to view or edit its fields. Completed sections show a green tick. Use the camera icon on eligible rows for quick scans.',
  },
];

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRSectionHubScreen({ navigation, route }: { navigation: any; route: any }) {
  const { user } = useAuth();
  const existingCert = route.params?.certificate as EICRCertificate | undefined;
  const routeCertType = route.params?.certificateType as CertificateType | undefined;
  const [cert, setCert] = useState<EICRCertificate>(() => {
    if (existingCert) {
      return {
        ...existingCert,
        certificateType: existingCert.certificateType ?? 'eicr',
        circuits: existingCert.circuits || [],
        observations: existingCert.observations || [],
        inspectionOutcomes: existingCert.inspectionOutcomes || {},
      };
    }
    return createBlankCertificate(routeCertType ?? 'eicr');
  });

  const certType = cert.certificateType ?? 'eicr';
  const certTypeInfo = CERTIFICATE_TYPE_INFO[certType];

  // Filter sections based on certificate type
  const applicableSectionKeys = CERTIFICATE_SECTIONS[certType] ?? CERTIFICATE_SECTIONS.eicr;
  const filteredSections = SECTIONS.filter((s) => applicableSectionKeys.includes(s.key));
  const [hasSaved, setHasSaved] = useState(!!existingCert);
  const [showHelp, setShowHelp] = useState(false);

  // Auto-show help on first visit
  useEffect(() => {
    AsyncStorage.getItem(EICR_HUB_HELP_KEY).then((val) => {
      if (!val) setShowHelp(true);
    });
  }, []);

  const handleDismissHelp = () => {
    AsyncStorage.setItem(EICR_HUB_HELP_KEY, 'true');
    setShowHelp(false);
  };

  // When returning from EICRReview, pick up the updated certificate
  useFocusEffect(
    useCallback(() => {
      const updated = route.params?.updatedCertificate as EICRCertificate | undefined;
      if (updated) {
        setCert({
          ...updated,
          circuits: updated.circuits || [],
          observations: updated.observations || [],
          inspectionOutcomes: updated.inspectionOutcomes || {},
        });
        // Clear the param so it doesn't re-apply on next focus
        navigation.setParams({ updatedCertificate: undefined });
      }
    }, [route.params?.updatedCertificate]),
  );

  const isEditing = !!existingCert;

  const saveDraft = async () => {
    if (!user?.id) return;
    try {
      const toSave: EICRCertificate = { ...cert, electricianId: user.id };
      await saveEICRCertificate(toSave, user.id);
      setHasSaved(true);
    } catch {
      // silent — best-effort save
    }
  };

  const handleBack = async () => {
    // Save draft before leaving if there's any data
    if (user?.id) {
      await saveDraft();
    }
    navigation.goBack();
  };

  // ── Instruction modal + camera extraction state ──
  const [instructionModal, setInstructionModal] = useState<{ visible: boolean; sectionKey: string }>({ visible: false, sectionKey: '' });
  const [analyzing, setAnalyzing] = useState(false);

  const handleFillAllVoice = () => {
    navigation.navigate('EICRVoiceCapture', { certificate: cert });
  };

  const handleScanCamera = () => {
    navigation.navigate('EICRCameraScan', { certificate: cert });
  };

  const handleSectionScan = (sectionKey: string) => {
    // Only camera-eligible sections can be scanned
    if (!CAMERA_ELIGIBLE_SECTIONS.has(sectionKey)) return;
    // Static sections show instruction modal first
    setInstructionModal({ visible: true, sectionKey });
  };

  const handleOpenCamera = async () => {
    const sectionKey = instructionModal.sectionKey;
    setInstructionModal({ visible: false, sectionKey: '' });

    // Wait for the modal to fully dismiss before presenting the camera.
    // On iOS, presenting a view controller while another is dismissing
    // causes the camera to be immediately closed.
    await new Promise((resolve) => setTimeout(resolve, 500));

    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Camera Required', 'Camera permission is needed to scan EICR sections.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: 'images',
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]?.base64) return;

      setAnalyzing(true);
      const extracted = await extractFieldsFromPhoto(result.assets[0].base64, sectionKey);
      setAnalyzing(false);

      if (Object.keys(extracted).length === 0) {
        Alert.alert('No Fields Found', 'Could not extract any values from the photo. Try again with a clearer photo.');
        return;
      }

      navigation.navigate('EICRFieldFill', {
        certificate: cert,
        mode: 'camera',
        targetSection: sectionKey,
        cameraResults: extracted,
      });
    } catch (e: any) {
      setAnalyzing(false);
      Alert.alert('Error', e?.message || 'Failed to process photo');
    }
  };

  const handleReviewFullForm = () => {
    navigation.navigate('EICRReview', { certificate: cert });
  };

  const handleSectionTap = (sectionKey: string) => {
    navigation.navigate('EICRReview', { certificate: cert, scrollToSection: sectionKey });
  };

  const completedCount = filteredSections.filter((s) => s.hasData(cert)).length;
  const totalSections = filteredSections.length;

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title={isEditing ? `Edit ${certTypeInfo.shortLabel}` : `New ${certTypeInfo.shortLabel}`}
        onBack={handleBack}
        rightAction={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <TouchableOpacity
              onPress={() => setShowHelp(true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="help-circle-outline" size={22} color={colors.text.tertiary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={saveDraft}>
              <Text style={{ ...typography.labelSm, color: colors.text.primary }}>Save</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Circular Progress Ring */}
        <ProgressRing completed={completedCount} total={totalSections} />

        {/* Action buttons in navy card */}
        <View style={styles.actionCard}>
          <View style={styles.actionCardInner}>
            <TouchableOpacity style={styles.actionCardButton} onPress={handleFillAllVoice} activeOpacity={0.7}>
              <View style={styles.actionIconCircle}>
                <Ionicons name="mic" size={22} color={colors.white} />
              </View>
              <Text style={styles.actionCardLabel}>Voice Fill</Text>
              <Text style={styles.actionCardDesc}>All sections</Text>
            </TouchableOpacity>

            <View style={styles.actionDivider} />

            <TouchableOpacity style={styles.actionCardButton} onPress={handleScanCamera} activeOpacity={0.7}>
              <View style={styles.actionIconCircle}>
                <Ionicons name="camera" size={22} color={colors.white} />
              </View>
              <Text style={styles.actionCardLabel}>Camera Scan</Text>
              <Text style={styles.actionCardDesc}>Photo capture</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Section Checklist */}
        <View style={styles.sectionList}>
          {filteredSections.map((section, index) => {
            const filled = section.hasData(cert);
            const count = getSectionCount(section.key, cert);

            return (
              <TouchableOpacity
                key={section.key}
                style={styles.sectionRow}
                onPress={() => handleSectionTap(section.key)}
                activeOpacity={0.6}
              >
                {/* Checkbox indicator */}
                <View style={styles.checkboxCol}>
                  {filled ? (
                    <View style={styles.checkboxFilled}>
                      <Ionicons name="checkmark" size={14} color={colors.white} />
                    </View>
                  ) : (
                    <View style={styles.checkboxEmpty} />
                  )}
                </View>

                {/* Icon + label */}
                <View style={styles.sectionInfo}>
                  <Ionicons
                    name={section.icon}
                    size={18}
                    color={filled ? colors.primary : colors.text.tertiary}
                    style={{ marginRight: spacing.md }}
                  />
                  <View style={styles.sectionTextCol}>
                    <Text style={[styles.sectionLabel, filled && styles.sectionLabelFilled]} numberOfLines={1}>
                      {section.label}
                    </Text>
                    {count && count !== '0' ? (
                      <Text style={styles.sectionCount}>{count} item{count !== '1' ? 's' : ''}</Text>
                    ) : null}
                  </View>
                </View>

                {/* Camera shortcut — only for eligible sections */}
                {CAMERA_ELIGIBLE_SECTIONS.has(section.key) && (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      handleSectionScan(section.key);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.sectionCameraBtn}
                  >
                    <Ionicons name="camera-outline" size={16} color={colors.text.tertiary} />
                  </TouchableOpacity>
                )}

                {/* Chevron */}
                <Ionicons name="chevron-forward" size={16} color={colors.border.default} />
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ height: 200 }} />
      </ScrollView>

      {/* Floating action card (above tab pill) */}
      <View style={styles.floatingCard}>
        <Button
          title="Review Full Form"
          size="sm"
          onPress={handleReviewFullForm}
          iconLeft={<Ionicons name="document-text-outline" size={14} color={colors.white} />}
        />
      </View>

      {/* Camera instruction modal */}
      <Modal visible={instructionModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Ionicons name="camera" size={40} color={colors.accent} />
            <Text style={styles.modalTitle}>Take a Photo</Text>
            <Text style={styles.modalBody}>
              {CAMERA_INSTRUCTIONS[instructionModal.sectionKey] || 'Take a clear photo of the relevant section.'}
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setInstructionModal({ visible: false, sectionKey: '' })}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalOpenBtn} onPress={handleOpenCamera}>
                <Ionicons name="camera" size={18} color={colors.white} />
                <Text style={styles.modalOpenText}>Open Camera</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Analyzing overlay */}
      {analyzing && (
        <View style={styles.analyzingOverlay}>
          <View style={styles.analyzingCard}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.analyzingText}>Analyzing photo...</Text>
          </View>
        </View>
      )}

      <HelpWalkthrough
        visible={showHelp}
        onDismiss={handleDismissHelp}
        slides={EICR_HELP_SLIDES}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
    paddingBottom: 0,
  },

  // Action card (navy)
  actionCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    ...shadows.md,
  },
  actionCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionCardButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  actionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  actionCardLabel: {
    ...typography.labelSm,
    color: colors.white,
  },
  actionCardDesc: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  actionDivider: {
    width: 1,
    height: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: spacing.lg,
  },

  // Section checklist
  sectionList: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
    overflow: 'hidden',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  checkboxCol: {
    marginRight: spacing.md,
  },
  checkboxFilled: {
    width: 22,
    height: 22,
    borderRadius: radii.xs,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxEmpty: {
    width: 22,
    height: 22,
    borderRadius: radii.xs,
    borderWidth: 1.5,
    borderColor: colors.border.default,
  },
  sectionInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTextCol: {
    flex: 1,
  },
  sectionLabel: {
    ...typography.bodySm,
    color: colors.text.primary,
  },
  sectionLabelFilled: {
    color: colors.text.primary,
    fontFamily: typography.label.fontFamily,
  },
  sectionCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 1,
  },
  sectionCameraBtn: {
    padding: spacing.sm,
    marginRight: spacing.sm,
  },

  // Floating card (above tab pill)
  floatingCard: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
  },

  // Camera instruction modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: layout.screenPadding,
  },
  modalCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    width: '100%',
    ...shadows.lg,
  },
  modalTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginTop: spacing.lg,
  },
  modalBody: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  modalCancelBtn: {
    paddingHorizontal: spacing.xl,
    height: 48,
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  modalCancelText: {
    ...typography.button,
    color: colors.text.primary,
  },
  modalOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    height: 48,
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    ...shadows.sm,
  },
  modalOpenText: {
    ...typography.button,
    color: colors.white,
  },

  // Analyzing overlay
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  analyzingCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.lg,
    ...shadows.lg,
  },
  analyzingText: {
    ...typography.label,
    color: colors.text.primary,
  },
});
