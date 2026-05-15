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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { EICRCertificate, CertificateType } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO, CERTIFICATE_SECTIONS } from '../../types/certificate';
import { saveEICRCertificate } from '../../lib/eicr-storage';
import { loadJobs } from '../../lib/storage';
import { Job } from '../../types/job';
import { useAuth } from '../../contexts/AuthContext';
import { ScreenContainer, ScreenHeader, Button, HelpWalkthrough, IconButton, TabFilter, ListRow } from '../../components/ui';
import { paymentStatusToAvatarStatus } from '../../components/ui/ListRow';
import { formatGBP } from '../../lib/utils';
import { buildCertificatePreviewHtml } from '../../lib/eicr-pdf';

// SPT-246 - Lazy-require WebView so the rest of the app still boots if
// the running build doesn't have react-native-webview linked (same
// pattern as OfficialQuoteScreen / SPT-234). Falls back to a
// "Rebuild required" message in Review mode when missing.
let WebView: any = null;
let webViewLoadError: string | null = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e: any) {
  webViewLoadError = e?.message || 'react-native-webview not in this build';
  console.log('[EICRSectionHub] WebView not available -', webViewLoadError);
}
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

// SPT-183 sweep — was a module-level StyleSheet.create using the static
// colors import. Frozen to LIGHT regardless of theme. Factory pattern
// lets ProgressRing pull the live palette via useColors().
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
    subtitle: 'Hold to talk and describe the installation. AI fills the fields — any section, any order.',
  },
  {
    icon: 'camera',
    title: 'Camera Scan',
    subtitle: 'Photograph paperwork or labels. AI extracts the values for you to review.',
  },
  {
    icon: 'list',
    title: 'Section Checklist',
    subtitle: 'Tap a section to edit. Green ticks mark completed. Camera icons offer quick scans.',
  },
];

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRSectionHubScreen({ navigation, route }: { navigation: any; route: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();
  const insets = useSafeAreaInsets();
  // SPT-236 follow-up — when this screen is reached via the FAB
  // "+ New Certificate" route (registered as 'NewCertificate' with
  // pageSheet presentation), render the sheet-style header that
  // matches OfficialQuoteScreen: title on the left + small grey
  // circular close X on the right. The regular slide-from-right
  // entry from EICRList stays with the standard ScreenHeader.
  const isSheet = route.name === 'NewCertificate';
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
  // SPT-219 — per-screen help button removed; walkthrough lives in Settings.

  // SPT-246 - 'edit' shows the section checklist (the existing UI).
  // 'review' renders the live cert HTML in a pinch-zoom WebView so the
  // electrician can see what the final certificate will look like.
  // Same Edit | Review pattern as OfficialQuoteScreen (SPT-234).
  const [mode, setMode] = useState<'edit' | 'review'>('edit');

  // SPT-246 - HTML for the Review mode WebView. Memoised so we only
  // rebuild when cert fields change, not on every render.
  const previewHtml = useMemo(() => buildCertificatePreviewHtml(cert), [cert]);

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
        Alert.alert('Camera Required', 'Camera permission needed to scan sections.');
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
        Alert.alert('No Fields Found', 'Couldn’t extract values. Try a clearer photo.');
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

  // SPT-246 - handleReviewFullForm removed: the "Review Full Form"
  // floating CTA was replaced by the Edit | Review TabFilter in the
  // sheet header, which renders the PDF preview inline. Per-section
  // taps still navigate to EICRReview to drop the user into the full
  // form scrolled to that section (a separate UX, not the same
  // double-sheet bug).

  const handleSectionTap = (sectionKey: string) => {
    navigation.navigate('EICRReview', { certificate: cert, scrollToSection: sectionKey });
  };

  const completedCount = filteredSections.filter((s) => s.hasData(cert)).length;
  const totalSections = filteredSections.length;

  // Link to Job — lets the electrician associate this cert with a customer job.
  // SPT-206 — picker is now a real iOS sheet (UISheetPresentationController)
  // presented via the LinkJobPicker stack screen.
  // SPT-248 — hold the full linked Job so the linked-state card can mirror
  // the HomeScreen Recent Leads row (avatar + address + total + date),
  // not just a name.
  const [linkedJob, setLinkedJob] = useState<Job | null>(null);

  useEffect(() => {
    if (!cert.jobId || !user?.id) return;
    loadJobs(user.id).then((jobs) => {
      const linked = jobs.find((j) => j.id === cert.jobId);
      if (linked) setLinkedJob(linked);
    });
  }, [cert.jobId, user?.id]);

  // SPT-218 — pill auto-hides on non-root screens now (FloatingTabBar
  // reads nav state). Per-screen useEffect override removed.

  const handleSelectJob = (job: Job) => {
    setCert((prev) => ({ ...prev, jobId: job.id }));
    setLinkedJob(job);
  };

  const handleUnlinkJob = () => {
    setCert((prev) => ({ ...prev, jobId: undefined }));
    setLinkedJob(null);
  };

  const handleLinkToJob = () => {
    navigation.navigate('LinkJobPicker', {
      currentJobId: cert.jobId,
      onSelect: handleSelectJob,
      onUnlink: handleUnlinkJob,
    });
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={isSheet ? [] : ['top']}>
      {isSheet ? (
        // SPT-236 follow-up — header layout mirrors OfficialQuoteScreen:
        // title on the left, small grey circular action buttons on the
        // right. Voice + Camera live up here (not as in-body buttons)
        // so the sheet has the same chrome as the New Invoice sheet.
        // X auto-saves via handleBack, so no separate tick action.
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>
            {isEditing ? `Edit ${certTypeInfo.shortLabel}` : `New ${certTypeInfo.shortLabel}`}
          </Text>
          <View style={styles.sheetHeaderRight}>
            {/* Voice pill (mic icon + label). Camera lives on the
                per-section camera glyphs — no need to duplicate it
                here. Pill matches the Unlink chip from LinkJobPicker:
                bg.input fill, pill radius, neutral primary text. */}
            <TouchableOpacity
              onPress={handleFillAllVoice}
              hitSlop={10}
              style={styles.sheetPillBtn}
              activeOpacity={0.7}
              accessibilityLabel="Voice Fill"
            >
              <Ionicons name="mic" size={14} color={colors.text.primary} />
              <Text style={styles.sheetPillText}>Voice</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleBack}
              hitSlop={10}
              style={styles.sheetClose}
              activeOpacity={0.7}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={colors.text.secondary} />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <ScreenHeader
          title={isEditing ? `Edit ${certTypeInfo.shortLabel}` : `New ${certTypeInfo.shortLabel}`}
          onBack={handleBack}
          rightAction={
            <TouchableOpacity onPress={saveDraft}>
              <Text style={{ ...typography.labelSm, color: colors.text.primary }}>Save</Text>
            </TouchableOpacity>
          }
        />
      )}

      {/* SPT-246 - Edit | Review segmented control directly under the
          header. Edit shows the section checklist (existing UI). Review
          renders the live cert HTML in a pinch-zoom WebView so the
          electrician sees exactly what the final PDF will look like.
          Same pattern as the Invoice sheet (SPT-234). */}
      <View style={styles.modeToggleRow}>
        <TabFilter
          tabs={['Edit', 'Review']}
          activeTab={mode === 'edit' ? 'Edit' : 'Review'}
          onTabChange={(tab) => setMode(tab === 'Review' ? 'review' : 'edit')}
        />
      </View>

      {mode === 'review' ? (
        <View style={styles.reviewContainer}>
          {WebView ? (
            <WebView
              originWhitelist={['*']}
              source={{ html: previewHtml }}
              style={styles.reviewWebView}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              scalesPageToFit
              bounces
              automaticallyAdjustContentInsets={false}
              contentInsetAdjustmentBehavior="never"
              injectedJavaScriptBeforeContentLoaded={`
                (function() {
                  var meta = document.createElement('meta');
                  meta.name = 'viewport';
                  meta.content = 'width=720, initial-scale=0.51, minimum-scale=0.4, maximum-scale=4, user-scalable=yes';
                  document.head.appendChild(meta);
                })();
                true;
              `}
            />
          ) : (
            <View style={styles.reviewFallback}>
              <Ionicons name="construct-outline" size={32} color={colors.text.tertiary} />
              <Text style={styles.reviewFallbackTitle}>Rebuild required</Text>
              <Text style={styles.reviewFallbackBody}>
                In-app preview needs the latest native build. Run{' '}
                <Text style={{ fontWeight: '600' }}>expo prebuild</Text> + an Xcode
                rebuild, or switch back to Edit to continue.
              </Text>
            </View>
          )}
        </View>
      ) : (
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

        {/* Link to Job — associates this cert with a customer.
            SPT-248 — when linked, render a Recent-Lead-style row
            (avatar + name + address + total + date) so the linked-lead
            UI matches what the user sees on Home. Unlinked state stays
            as the original CTA so the call to action reads clearly. */}
        {linkedJob ? (() => {
          const name = linkedJob.quote.customer_name || 'No name';
          const initials =
            name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('') || '?';
          const total =
            linkedJob.officialQuote?.total_estimate_high ??
            linkedJob.quote.total_estimate_high ??
            0;
          const dateLabel = new Date(linkedJob.createdAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          });
          return (
            <View style={styles.linkedJobCard}>
              <ListRow
                title={name}
                subtitle={linkedJob.quote.customer_address || 'No address'}
                avatarInitials={initials}
                avatarStatus={paymentStatusToAvatarStatus(linkedJob.paymentStatus)}
                rightLabel={formatGBP(total)}
                rightSublabel={dateLabel}
                onPress={handleLinkToJob}
                separator={false}
              />
            </View>
          );
        })() : (
          <TouchableOpacity
            style={styles.linkJobRow}
            onPress={handleLinkToJob}
            activeOpacity={0.7}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.linkJobLabel}>Link to Job</Text>
              <Text style={styles.linkJobHint}>Link this cert to a customer</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        )}

        {/* Voice Fill + Camera Scan: in the sheet header (top right) for
            the pageSheet path; rendered as in-body buttons for the
            regular push path so the editing flow keeps a familiar
            action surface. (SPT-143 originally; sheet-header variant
            added in SPT-236 follow-up.) */}
        {!isSheet && (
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
        )}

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
      )}

      {/* SPT-246 - "Review Full Form" floating CTA removed. The Review
          tab in the segmented control above replaces it; tapping Review
          shows the live PDF preview without stacking a second sheet. */}

      {/* Camera instruction modal */}
      <Modal visible={instructionModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Ionicons name="camera" size={40} color={colors.accent} />
            <Text style={styles.modalTitle}>Take a Photo</Text>
            <Text style={styles.modalBody}>
              {CAMERA_INSTRUCTIONS[instructionModal.sectionKey] || 'Take a clear photo of the section.'}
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

  // SPT-236 follow-up — sheet header treatment matches OfficialQuoteScreen
  // (title left, small grey circular action buttons right). Only used
  // when route.name === 'NewCertificate' (the FAB pageSheet entry).
  // paddingTop gives the title breathing room from the sheet's
  // rounded top edge; paddingHorizontal matches scrollContent so the
  // title's left edge is in line with the left edge of every body
  // card (progress card, Link-to-Job row, section list).
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sheetClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // SPT-246 - Edit | Review segmented control row + WebView styles.
  modeToggleRow: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
  },
  reviewContainer: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  reviewWebView: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  reviewFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    gap: spacing.md,
  },
  reviewFallbackTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  reviewFallbackBody: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  // Labelled-pill buttons used for Voice / Camera in the sheet header.
  // Matches the Unlink pill in LinkJobPickerScreen (same bg, same
  // radius), minus the red text / "Unlink" word.
  sheetPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.input,
  },
  sheetPillText: {
    ...typography.labelSm,
    color: colors.text.primary,
  },

  // Progress card — SPT-229 dropped the hairline frame to match the
  // borderless-card rule codified in Design.md.
  progressCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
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
  // SPT-229 — borderless cards.
  linkJobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  // SPT-248 — linked-state card wrapper mirrors HomeScreen.leadsCard so
  // the ListRow inside reads identically to a Recent Lead row.
  linkedJobCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    ...shadows.sm,
    marginBottom: spacing.md,
    overflow: 'hidden',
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
  // SPT-229 — borderless cards.
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    ...shadows.sm,
  },
  actionBtnLabel: {
    ...typography.label,
    color: colors.text.primary,
  },

  // Section checklist — SPT-229 borderless.
  sectionList: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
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
