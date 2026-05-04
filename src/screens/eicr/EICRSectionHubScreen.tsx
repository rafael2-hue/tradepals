import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { tabBarVisibility } from '../../lib/tabBarVisibility';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { EICRCertificate, CertificateType } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO, CERTIFICATE_SECTIONS } from '../../types/certificate';
import { saveEICRCertificate } from '../../lib/eicr-storage';
import { loadJobs } from '../../lib/storage';
import { Job } from '../../types/job';
import { useAuth } from '../../contexts/AuthContext';
import { ScreenContainer, ScreenHeader, Button, HelpWalkthrough, IconButton } from '../../components/ui';
import { useKeyboard } from '../../hooks/useKeyboardVisible';
import type { HelpSlide } from '../../components/ui';
import { DYNAMIC_SECTIONS, CAMERA_INSTRUCTIONS, CAMERA_ELIGIBLE_SECTIONS } from '../../constants/eicr-fields';
import { extractFieldsFromPhoto } from '../../lib/eicr-camera-extract';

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
  // EIC-specific
  { key: 'design', label: 'Design & Construction', icon: 'build', hasData: (c) => !!(c as any).designerName || !!(c as any).installerName },
  // MEIWC-specific
  { key: 'work_description', label: 'Minor Works Description', icon: 'clipboard', hasData: (c) => !!(c as any).descriptionOfWork },
  { key: 'circuit_details', label: 'Circuit & Test Results', icon: 'git-branch', hasData: (c) => !!(c as any).meiwcCircuitDesignation },
  { key: 'test_results', label: 'Test Results', icon: 'speedometer', hasData: (c) => !!(c as any).meiwcContinuity },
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
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const progressStyles = useMemo(() => makeProgressStyles(colors), [colors]);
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

// SPT-183 sweep — was a module-level StyleSheet.create using static
// `import { colors }`. Frozen to LIGHT regardless of theme. Factory
// pattern lets ProgressRing pull the live palette via useColors().
const makeProgressStyles = (
  colors: ReturnType<typeof useColors>,
) => StyleSheet.create({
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
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();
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

  // SPT-92 — walkthrough no longer auto-pops on fresh signup. Manual
  // help button still triggers it via setShowHelp(true).
  const handleDismissHelp = () => {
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
    // When this screen was opened fresh (e.g. from the Certs tab's "new cert"
    // action) there's no screen behind us on the stack — goBack() throws
    // "GO_BACK was not handled". Fall back to navigating to the cert list,
    // or to the top of the tab if the list isn't on this stack either.
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else if (typeof navigation.navigate === 'function') {
      navigation.navigate('EICRList');
    }
  };

  // ── Instruction modal + camera extraction state ──
  const [instructionModal, setInstructionModal] = useState<{ visible: boolean; sectionKey: string }>({ visible: false, sectionKey: '' });
  const [analyzing, setAnalyzing] = useState(false);

  const handleFillAllVoice = () => {
    navigation.navigate('EICRVoiceCapture', { certificate: cert, certificateType: certType });
  };

  const handleScanCamera = () => {
    navigation.navigate('EICRCameraScan', { certificate: cert, certificateType: certType });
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
        Alert.alert('Camera Required', 'Camera permission is needed to scan certificate sections.');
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

  // Link to Job — lets the electrician associate this cert with a customer job
  const [linkedJobName, setLinkedJobName] = useState<string | null>(null);
  const [jobPickerVisible, setJobPickerVisible] = useState(false);
  const [jobPickerList, setJobPickerList] = useState<Job[]>([]);
  const [jobPickerSearch, setJobPickerSearch] = useState('');
  const [jobPickerLoading, setJobPickerLoading] = useState(false);

  useEffect(() => {
    if (!cert.jobId || !user?.id) return;
    loadJobs(user.id).then((jobs) => {
      const linked = jobs.find((j) => j.id === cert.jobId);
      if (linked) setLinkedJobName(linked.quote.customer_name);
    });
  }, [cert.jobId, user?.id]);

  // SPT-188 — same fix as OfficialQuote: hide the floating tab pill
  // while this screen is focused so it doesn't overlap the section
  // list / Save action when reached via FAB → New Certificate.
  // Uses the global slide-out + fade animation instead of a snap.
  useEffect(() => {
    tabBarVisibility.set(true);
    return () => {
      tabBarVisibility.set(false);
    };
  }, []);

  const handleLinkToJob = async () => {
    if (!user?.id) return;
    setJobPickerLoading(true);
    setJobPickerVisible(true);
    const jobs = await loadJobs(user.id);
    setJobPickerList(jobs);
    setJobPickerLoading(false);
  };

  const handleSelectJob = (job: Job) => {
    setCert((prev) => ({ ...prev, jobId: job.id }));
    setLinkedJobName(job.quote.customer_name);
    setJobPickerVisible(false);
    setJobPickerSearch('');
  };

  const handleUnlinkJob = () => {
    setCert((prev) => ({ ...prev, jobId: undefined }));
    setLinkedJobName(null);
    setJobPickerVisible(false);
    setJobPickerSearch('');
  };

  const filteredPickerJobs = jobPickerSearch.trim().length > 0
    ? jobPickerList.filter((j) => {
        const q = jobPickerSearch.trim().toLowerCase();
        return (
          j.quote.customer_name?.toLowerCase().includes(q) ||
          j.quote.customer_address?.toLowerCase().includes(q) ||
          j.quote.job_summary?.toLowerCase().includes(q)
        );
      })
    : jobPickerList;

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title={isEditing ? `Edit ${certTypeInfo.shortLabel}` : `New ${certTypeInfo.shortLabel}`}
        onBack={handleBack}
        rightAction={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <IconButton onPress={() => setShowHelp(true)} accessibilityLabel="Help">
              <Ionicons name="help-circle" size={20} color={colors.text.primary} />
            </IconButton>
            <TouchableOpacity onPress={saveDraft}>
              <Text style={{ ...typography.labelSm, color: colors.text.primary }}>Save</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Progress summary card */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>{completedCount} of {totalSections} sections</Text>
            <Text style={styles.progressPercent}>{totalSections > 0 ? Math.round((completedCount / totalSections) * 100) : 0}%</Text>
          </View>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${totalSections > 0 ? (completedCount / totalSections) * 100 : 0}%` }]} />
          </View>
        </View>

        {/* Link to Job — associates this cert with a customer */}
        <TouchableOpacity
          style={styles.linkJobRow}
          onPress={handleLinkToJob}
          activeOpacity={0.7}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.linkJobLabel}>
              {linkedJobName ? `Linked to ${linkedJobName}` : 'Link to Job'}
            </Text>
            {!linkedJobName && (
              <Text style={styles.linkJobHint}>Associate this certificate with a customer</Text>
            )}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>

        {/* Action buttons — light style. Voice Fill + Camera Scan are a
            visual pair: filled icon in accent colour + default bold label
            so they read as one coherent action group (SPT-143). */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleFillAllVoice} activeOpacity={0.7}>
            <Ionicons name="mic" size={20} color={colors.accent} />
            <Text style={styles.actionBtnLabel}>Voice Fill</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={handleScanCamera} activeOpacity={0.7}>
            <Ionicons name="camera" size={20} color={colors.accent} />
            <Text style={styles.actionBtnLabel}>Camera Scan</Text>
          </TouchableOpacity>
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
      <View
        style={[
          styles.floatingCard,
          keyboardUp && { bottom: keyboardHeight, paddingBottom: spacing.sm },
        ]}
      >
        <Button
          title="Review Full Form"
          variant="payment"
          size="lg"
          fullWidth
          onPress={handleReviewFullForm}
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

      {/* Job picker modal — SPT-55: the sheet needs to lift above the keyboard
          when the search input is focused so the results stay visible. */}
      <Modal visible={jobPickerVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.pickerOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Link to Job</Text>
              <TouchableOpacity onPress={() => { setJobPickerVisible(false); setJobPickerSearch(''); }}>
                <Text style={styles.pickerCancel}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pickerSearchBar}>
              <Ionicons name="search" size={16} color={colors.text.tertiary} />
              <TextInput
                style={styles.pickerSearchInput}
                value={jobPickerSearch}
                onChangeText={setJobPickerSearch}
                placeholder="Search jobs..."
                placeholderTextColor={colors.text.tertiary}
                autoCorrect={false}
                autoCapitalize="none"
              />
            </View>

            {cert.jobId && (
              <TouchableOpacity style={styles.pickerUnlinkRow} onPress={handleUnlinkJob}>
                <Text style={styles.pickerUnlinkText}>Unlink Current Job</Text>
              </TouchableOpacity>
            )}

            {jobPickerLoading ? (
              <ActivityIndicator size="large" color={colors.payment} style={{ marginTop: spacing.xxl }} />
            ) : filteredPickerJobs.length === 0 ? (
              <Text style={styles.pickerEmpty}>
                {jobPickerSearch.trim().length > 0 ? 'No matching jobs' : 'No jobs yet'}
              </Text>
            ) : (
              <FlatList
                data={filteredPickerJobs}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.pickerJobRow,
                      item.id === cert.jobId && styles.pickerJobRowActive,
                    ]}
                    onPress={() => handleSelectJob(item)}
                    activeOpacity={0.6}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerJobName}>{item.quote.customer_name}</Text>
                      {item.quote.customer_address ? (
                        <Text style={styles.pickerJobAddress} numberOfLines={1}>
                          {item.quote.customer_address}
                        </Text>
                      ) : null}
                    </View>
                    {item.id === cert.jobId && (
                      <Ionicons name="checkmark" size={18} color={colors.payment} />
                    )}
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <HelpWalkthrough
        visible={showHelp}
        onDismiss={handleDismissHelp}
        slides={EICR_HELP_SLIDES}
      />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
    paddingBottom: 0,
  },

  // Progress card
  progressCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  progressTitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  progressPercent: {
    ...typography.label,
    color: colors.text.primary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: colors.bg.input,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 6,
    backgroundColor: colors.status.success,
    borderRadius: 3,
  },

  // Action buttons
  linkJobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  linkJobLabel: {
    ...typography.label,
    color: colors.text.primary,
  },
  linkJobHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  actionBtnLabel: {
    ...typography.label,
    color: colors.text.primary,
  },

  // Section checklist
  sectionList: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    overflow: 'hidden',
    ...shadows.sm,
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

  // Floating card
  floatingCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  floatingCardKeyboard: {
    paddingBottom: spacing.sm,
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

  // Job picker modal
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: colors.bg.screen,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '75%',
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
  pickerCancel: {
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
  pickerUnlinkRow: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  pickerUnlinkText: {
    ...typography.label,
    color: colors.status.error,
  },
  pickerEmpty: {
    ...typography.body,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  pickerJobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  pickerJobRowActive: {
    backgroundColor: colors.statusBg.info,
  },
  pickerJobName: {
    ...typography.label,
    color: colors.text.primary,
  },
  pickerJobAddress: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
});
