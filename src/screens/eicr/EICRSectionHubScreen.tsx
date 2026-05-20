import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { EICRCertificate, CertificateType } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import { saveEICRCertificate, deleteEICRCertificate, loadEICRCertificate } from '../../lib/eicr-storage';
import { MenuView } from '@react-native-menu/menu';
import { shareCertificatePdf } from '../../lib/eicr-pdf';
import { loadJobs } from '../../lib/storage';
import { Job } from '../../types/job';
import { useAuth } from '../../contexts/AuthContext';
import { ScreenContainer, ScreenHeader, TabFilter, ListRow, IconButton } from '../../components/ui';
import { paymentStatusToAvatarStatus } from '../../components/ui/ListRow';
import { formatGBP } from '../../lib/utils';
import { buildCertificatePreviewHtml } from '../../lib/eicr-pdf';
import VoiceDictationOverlay from '../../components/ui/VoiceDictationOverlay';
import { useVoiceCapture } from '../../hooks/useVoiceCapture';
import { useKeyboard } from '../../hooks/useKeyboardVisible';
import EICRFormBody from './EICRFormBody';
import { BOOLEAN_FIELDS, NUMERIC_FIELDS, CAMERA_INSTRUCTIONS, CAMERA_ELIGIBLE_SECTIONS } from '../../constants/eicr-fields';
import { extractFieldsFromPhoto } from '../../lib/eicr-camera-extract';

// SPT-246 - Lazy-require WebView so the rest of the app still boots if
// the running build doesn't have react-native-webview linked.
let WebView: any = null;
let webViewLoadError: string | null = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e: any) {
  webViewLoadError = e?.message || 'react-native-webview not in this build';
  console.log('[EICRSectionHub] WebView not available -', webViewLoadError);
}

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

// SPT-250 — merge a flat field map (from voice routing or camera
// extraction) into a certificate. Same coercion logic that used to live
// in EICRFieldFillScreen.handleDone.
function applyFieldMapToCert(
  prev: EICRCertificate,
  fieldMap: Record<string, string>,
): EICRCertificate {
  const next: any = { ...prev };
  for (const [key, value] of Object.entries(fieldMap)) {
    if (value == null || value === '') continue;
    if (BOOLEAN_FIELDS.has(key)) {
      next[key] = String(value).toLowerCase() === 'true';
    } else if (NUMERIC_FIELDS.has(key)) {
      const num = parseFloat(String(value));
      next[key] = isNaN(num) ? value : num;
    } else {
      next[key] = value;
    }
  }
  return next as EICRCertificate;
}

// ── Main Screen ────────────────────────────────────────────────────────

export default function EICRSectionHubScreen({ navigation, route }: { navigation: any; route: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  // SPT-258 — useKeyboard returns visibility + height + meta.duration so
  // the bottom bar can ride the keyboard frame-perfectly via an
  // Animated.Value (see ManualAuthoringScreen for the canonical pattern).
  const { visible: keyboardUp, height: keyboardHeight, meta: kbMeta } = useKeyboard();
  const HOME_INDICATOR_PAD = 34;
  const padBottom = useRef(new Animated.Value(HOME_INDICATOR_PAD)).current;
  useEffect(() => {
    Animated.timing(padBottom, {
      toValue: keyboardUp ? keyboardHeight + spacing.sm : HOME_INDICATOR_PAD,
      duration: kbMeta.duration,
      useNativeDriver: false,
    }).start();
  }, [keyboardUp, keyboardHeight, kbMeta.duration, padBottom]);
  // SPT-236 follow-up — when this screen is reached via the FAB
  // "+ New Certificate" route (registered as 'NewCertificate' with
  // pageSheet presentation), render the sheet-style header that
  // matches OfficialQuoteScreen.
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

  const isEditing = !!existingCert;

  // SPT-246 - 'edit' shows the form. 'review' renders the live cert HTML
  // in a pinch-zoom WebView so the electrician can see what the final
  // certificate will look like. Same pattern as the invoice sheet.
  const [mode, setMode] = useState<'edit' | 'review'>('edit');

  // SPT-246 - HTML for the Review mode WebView. Memoised.
  const previewHtml = useMemo(() => buildCertificatePreviewHtml(cert), [cert]);

  // SPT-250 — save/complete/share handlers lifted up from
  // EICRReviewScreen so editing + saving live in this one sheet. End of
  // story (per the SPT-250 acceptance).
  const certLabel = CERTIFICATE_TYPE_INFO[certType]?.shortLabel ?? 'EICR';
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // SPT-250 — Voice dictation lives inside the sheet now via the shared
  // VoiceDictationOverlay (matching OfficialQuoteScreen). Speaking
  // updates cert fields directly — no push to EICRVoiceCapture.
  //
  // We pass `certificate` (not `onProcess`) so useVoiceCapture runs the
  // existing routeTranscript() pipeline and returns the field map from
  // finish(). finishVoice() below merges that map into cert.
  const [voiceMode, setVoiceMode] = useState(false);
  const voice = useVoiceCapture({ certificate: cert });
  // Wrap voice.finish so we can merge the routed field map into cert.
  const finishVoice = useCallback(async () => {
    const result = await voice.finish();
    if (result && typeof result === 'object' && !Array.isArray(result)) {
      const mapped = result as Record<string, string>;
      if (Object.keys(mapped).length > 0) {
        setCert((prev) => applyFieldMapToCert(prev, mapped));
      }
    }
    setVoiceMode(false);
  }, [voice]);

  const voiceForOverlay = useMemo(
    () => ({
      isRecording: voice.isRecording,
      isProcessing: voice.isProcessing,
      amplitude: voice.amplitude,
      transcript: voice.transcript,
      partialTranscript: voice.partialTranscript,
      duration: voice.duration,
      error: voice.error,
      startRecording: voice.startRecording,
      finish: finishVoice,
    }),
    [voice, finishVoice],
  );

  // When returning from EICRReview (legacy push path still exists for
  // backward-compat / global search), pick up the updated certificate
  // from explicit route params.
  //
  // SPT-291 — also refetch the cert from the DB on focus when this is
  // the pushed (locked) variant of the screen. The pageSheet edit
  // variant (`NewCertificate` route) saves edits to DB when it
  // dismisses; when focus returns to the pushed page underneath, this
  // pulls those edits so the read-only view shows the latest data
  // immediately (instead of forcing the user to back out to the list
  // and re-tap).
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
        navigation.setParams({ updatedCertificate: undefined });
        return;
      }
      // Only the pushed (read-only) variant needs the post-edit refresh
      // pull. The pageSheet variant already holds the freshest copy.
      if (route.name === 'EICRSectionHub' && cert.id && user?.id) {
        let alive = true;
        loadEICRCertificate(cert.id, user.id).then((latest) => {
          if (alive && latest) {
            setCert({
              ...latest,
              circuits: latest.circuits || [],
              observations: latest.observations || [],
              inspectionOutcomes: latest.inspectionOutcomes || {},
            });
          }
        });
        return () => { alive = false; };
      }
    }, [route.params?.updatedCertificate, route.name, cert.id, user?.id]),
  );

  const handleSaveDraft = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const toSave: EICRCertificate = {
        ...cert,
        status: 'in_progress',
        electricianId: user.id,
      };
      await saveEICRCertificate(toSave, user.id);
      Alert.alert('Saved', `${certLabel} draft saved.`);
    } catch (e) {
      Alert.alert('Error', 'Failed to save draft.');
    }
    setSaving(false);
  };

  const handleComplete = async () => {
    if (!user?.id) return;
    if (!cert.installationAddress) {
      Alert.alert('Missing Data', 'Enter the installation address.');
      return;
    }
    setSaving(true);
    try {
      const toSave: EICRCertificate = {
        ...cert,
        status: 'completed',
        completedAt: Date.now(),
        electricianId: user.id,
      };
      await saveEICRCertificate(toSave, user.id);

      setExporting(true);
      try {
        await shareCertificatePdf(toSave);
      } catch (pdfErr) {
        console.error('[EICR] PDF export error:', pdfErr);
        Alert.alert('Saved', `${certLabel} completed. PDF export may have failed.`);
      }
      setExporting(false);
      setCert(toSave);
      // SPT-250 follow-up — re-completing after Edit-mode reverts to
      // the locked state automatically, matching the user's mental
      // model that Complete = finalised.
      setEditingCompleted(false);
    } catch (e) {
      Alert.alert('Error', 'Failed to complete certificate.');
    }
    setSaving(false);
  };

  const handleSharePdf = async () => {
    setExporting(true);
    try {
      await shareCertificatePdf(cert);
    } catch (e: any) {
      console.error('[PDF Export]', e?.message || e, e?.stack);
      Alert.alert('Error', `Failed to generate PDF: ${e?.message || 'Unknown error'}`);
    }
    setExporting(false);
  };

  const handleBack = async () => {
    // Best-effort silent save before leaving.
    if (user?.id) {
      try {
        const toSave: EICRCertificate = { ...cert, electricianId: user.id };
        await saveEICRCertificate(toSave, user.id);
      } catch {
        // silent — best-effort save
      }
    }
    if (voiceMode) { voice.cancel(); setVoiceMode(false); }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else if (typeof navigation.navigate === 'function') {
      navigation.navigate('EICRList');
    }
  };

  // ── Instruction modal + camera extraction state ──
  const [instructionModal, setInstructionModal] = useState<{ visible: boolean; sectionKey: string }>({ visible: false, sectionKey: '' });
  const [analyzing, setAnalyzing] = useState(false);

  // SPT-250 — camera-eligible sections can still trigger a per-section
  // scan, but the extracted values are merged into cert directly
  // instead of being pushed to EICRFieldFill (which would double-stack).
  const handleSectionScan = (sectionKey: string) => {
    if (!CAMERA_ELIGIBLE_SECTIONS.has(sectionKey)) return;
    setInstructionModal({ visible: true, sectionKey });
  };

  const handleOpenCamera = async () => {
    const sectionKey = instructionModal.sectionKey;
    setInstructionModal({ visible: false, sectionKey: '' });

    // Wait for the modal to dismiss before presenting the camera.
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

      // Merge inline rather than pushing to EICRFieldFill.
      setCert((prev) => applyFieldMapToCert(prev, extracted));
    } catch (e: any) {
      setAnalyzing(false);
      Alert.alert('Error', e?.message || 'Failed to process photo');
    }
  };

  // Link to Job — lets the electrician associate this cert with a customer job.
  const [linkedJob, setLinkedJob] = useState<Job | null>(null);

  useEffect(() => {
    if (!cert.jobId || !user?.id) return;
    loadJobs(user.id).then((jobs) => {
      const linked = jobs.find((j) => j.id === cert.jobId);
      if (linked) setLinkedJob(linked);
    });
  }, [cert.jobId, user?.id]);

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

  // ScrollView ref for the EICRFormBody auto-scroll-to-section.
  const scrollViewRef = useRef<ScrollView>(null);
  const scrollToSection = route.params?.scrollToSection as string | undefined;

  // SPT-250 follow-up — once a cert is completed it's locked: the
  // bottom Save/Complete/Export bar disappears and the header swaps the
  // Voice pill for a "…" UIMenu (Edit / Send / Delete).
  //
  // SPT-291 — when this screen is opened with `forceEdit: true` (the
  // ellipsis > Edit path from the locked pushed page), `editingCompleted`
  // initialises to true so the form opens in edit mode immediately
  // regardless of cert.status. This lets a completed cert get edited
  // again inside the pageSheet pop-up the user expects.
  const [editingCompleted, setEditingCompleted] = useState(
    !!route.params?.forceEdit,
  );
  const isLocked = cert.status === 'completed' && !editingCompleted;

  const handleMenuAction = (event: string) => {
    if (event === 'edit') {
      // SPT-291 — present the editable pageSheet over the current
      // (locked) pushed page. NewCertificate is the pageSheet variant
      // of this same screen; `forceEdit:true` makes it open in edit
      // mode even though cert.status === 'completed'. Dismissing the
      // sheet (swipe down or Complete) returns the user to the pushed
      // page, which refreshes its data on focus.
      navigation.navigate('NewCertificate', {
        certificate: cert,
        certificateType: cert.certificateType ?? 'eicr',
        forceEdit: true,
      });
    } else if (event === 'send') {
      handleSharePdf();
    } else if (event === 'delete') {
      Alert.alert(
        `Delete ${certTypeInfo.shortLabel}`,
        'This cannot be undone. The certificate will be removed permanently.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              if (cert.id && user?.id) {
                await deleteEICRCertificate(cert.id, user.id);
              }
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else if (typeof navigation.navigate === 'function') {
                navigation.navigate('EICRList');
              }
            },
          },
        ],
      );
    }
  };

  const lockedMenuActions = [
    { id: 'edit', title: 'Edit Certificate', image: Platform.select({ ios: 'pencil', android: undefined }) as any },
    { id: 'send', title: 'Send Certificate', image: Platform.select({ ios: 'square.and.arrow.up', android: undefined }) as any },
    { id: 'delete', title: 'Delete Certificate', attributes: { destructive: true }, image: Platform.select({ ios: 'trash', android: undefined }) as any },
  ];

  return (
    <ScreenContainer scroll={false} padded={false} edges={isSheet ? [] : ['top']}>
      {isSheet ? (
        // SPT-236 follow-up — header layout mirrors OfficialQuoteScreen.
        // SPT-250 — voice pill no longer pushes; toggles inline overlay.
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>
            {certTypeInfo.shortLabel}
          </Text>
          <View style={styles.sheetHeaderRight}>
            {/* SPT-250 follow-up — when the cert is locked (completed and
                not being edited), swap the Voice pill for a "…" UIMenu
                exposing Edit / Send / Delete. Pre-complete or while
                editing a completed cert, keep the Voice pill. */}
            {isLocked ? (
              <MenuView
                title=""
                onPressAction={({ nativeEvent }) => handleMenuAction(nativeEvent.event)}
                actions={lockedMenuActions}
              >
                <TouchableOpacity
                  hitSlop={10}
                  style={styles.sheetPillBtn}
                  activeOpacity={0.7}
                  accessibilityLabel="Certificate actions"
                >
                  <Ionicons name="ellipsis-horizontal" size={14} color={colors.text.primary} />
                </TouchableOpacity>
              </MenuView>
            ) : mode === 'edit' ? (
              <TouchableOpacity
                onPress={() => {
                  if (voiceMode) { voice.cancel(); setVoiceMode(false); }
                  else setVoiceMode(true);
                }}
                hitSlop={10}
                style={styles.sheetPillBtn}
                activeOpacity={0.7}
                accessibilityLabel="Voice Fill"
              >
                <Ionicons
                  name={voiceMode ? 'create-outline' : 'mic'}
                  size={14}
                  color={colors.text.primary}
                />
                <Text style={styles.sheetPillText}>{voiceMode ? 'Edit' : 'Voice'}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => {
                if (voiceMode) { voice.cancel(); setVoiceMode(false); }
                else handleBack();
              }}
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
          title={certTypeInfo.shortLabel}
          onBack={handleBack}
          rightAction={
            isLocked ? (
              // SPT-250 polish — on the push (non-sheet) path the action
              // pill should match the canonical white-circle IconButton
              // used elsewhere in the app's headers (back chevron, help
              // glyph, etc.). The grey pill is reserved for the pageSheet
              // header where it reads against the off-white sheet
              // background.
              <MenuView
                title=""
                onPressAction={({ nativeEvent }) => handleMenuAction(nativeEvent.event)}
                actions={lockedMenuActions}
              >
                <IconButton accessibilityLabel="Certificate actions">
                  <Ionicons name="ellipsis-horizontal" size={18} color={colors.text.primary} />
                </IconButton>
              </MenuView>
            ) : mode === 'edit' ? (
              <TouchableOpacity
                onPress={() => {
                  if (voiceMode) { voice.cancel(); setVoiceMode(false); }
                  else setVoiceMode(true);
                }}
                hitSlop={10}
                style={styles.sheetPillBtn}
                activeOpacity={0.7}
                accessibilityLabel="Voice Fill"
              >
                <Ionicons
                  name={voiceMode ? 'create-outline' : 'mic'}
                  size={14}
                  color={colors.text.primary}
                />
                <Text style={styles.sheetPillText}>{voiceMode ? 'Edit' : 'Voice'}</Text>
              </TouchableOpacity>
            ) : undefined
          }
        />
      )}

      {/* SPT-246 - Edit | Review segmented control */}
      <View style={styles.modeToggleRow}>
        <TabFilter
          tabs={['Edit', 'Review']}
          activeTab={mode === 'edit' ? 'Edit' : 'Review'}
          onTabChange={(tab) => {
            if (voiceMode && tab === 'Review') {
              voice.cancel();
              setVoiceMode(false);
            }
            setMode(tab === 'Review' ? 'review' : 'edit');
          }}
        />
      </View>

      {/* SPT-250 — voice dictation overlay sits above the form when
          active. Matches the OfficialQuoteScreen pattern (SPT-161). */}
      {voiceMode && mode === 'edit' && (
        <VoiceDictationOverlay
          voice={voiceForOverlay}
          topOffset={isSheet ? 52 + 44 : 100}
          hint={voice.isProcessing ? 'Routing your dictation to the right fields' : undefined}
        />
      )}

      {/* SPT-258 — KeyboardAvoidingView removed (it doubled the lift on
          top of the bar's animated paddingBottom, leaving the bar
          floating hundreds of px above the keyboard). Mirrors the
          ManualAuthoringScreen / OfficialQuoteScreen pattern: a plain
          flex:1 wrapper holds the ScrollView and the bar, ScrollView
          handles its own focused-input scroll via the inset adjust
          flags, and the bar's animated paddingBottom lifts the
          buttons flush above the keyboard. */}
      <View style={{ flex: 1 }}>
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
          <ScrollView
            ref={scrollViewRef}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* SPT-250 follow-up — subtle section header for the linked-job
                card, matching the QUICK SCAN label style below.
                SPT-250 polish — first header zeros its marginTop so it
                sits flush against the tab strip. */}
            <Text style={[styles.sectionHeaderLabel, { marginTop: 0 }]}>JOB</Text>

            {/* Link to Job — associates this cert with a customer */}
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

            {/* SPT-250 follow-up — QUICK SCAN moved up to sit right under
                the linked-job card so the per-section camera affordances
                are reachable without scrolling past the entire form.
                SPT-250 polish — hidden when the cert is locked (post-
                complete and not in Edit override) — there's nothing to
                scan into once the cert is finalised. */}
            {!isLocked && Array.from(CAMERA_ELIGIBLE_SECTIONS).length > 0 && (
              <View style={styles.cameraShortcuts}>
                <Text style={styles.sectionHeaderLabel}>QUICK SCAN</Text>
                {/* SPT-250 polish — chips swipe horizontally instead of
                    wrapping. Keeps the row to a single line so the form
                    body stays close to the linked-job card. */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.cameraShortcutsScroll}
                  contentContainerStyle={styles.cameraShortcutsRow}
                >
                  {Array.from(CAMERA_ELIGIBLE_SECTIONS).map((sectionKey) => (
                    <TouchableOpacity
                      key={sectionKey}
                      style={styles.cameraShortcutChip}
                      onPress={() => handleSectionScan(sectionKey)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="camera-outline" size={14} color={colors.text.primary} />
                      <Text style={styles.cameraShortcutText}>
                        {sectionKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* SPT-250 follow-up — section header above the form body. */}
            <Text style={styles.sectionHeaderLabel}>DETAILS</Text>

            {/* SPT-250 — Cert form body. All editing happens inline now;
                tapping a section just expands the CollapsibleSection in
                place, no nested push.
                SPT-291 — when the cert is locked (status='completed'
                and not in edit override), `locked` propagates through
                the form body's context so every TextInput renders
                read-only. Sections still expand/collapse so the
                electrician can review what they entered. */}
            <EICRFormBody
              cert={cert}
              setCert={setCert}
              scrollToSection={scrollToSection}
              scrollViewRef={scrollViewRef}
              locked={isLocked}
            />

            <View style={{ height: keyboardUp ? spacing.lg : 120 }} />
          </ScrollView>
        )}

        {/* SPT-250 — bottom action bar lifted from EICRReviewScreen so
            all complete / export happens inside the same sheet.
            Keyboard-aware via useKeyboardVisible.
            SPT-250 follow-up — Save button removed: swipe-down /
            close-X already silently saves the cert as a draft via
            handleBack, so an explicit Save was redundant. Bar is
            hidden entirely once the cert is locked (status='completed'
            and not in edit override) — the "…" header menu takes
            over from there. */}
        {mode === 'edit' && !voiceMode && !isLocked && (
          <Animated.View style={[styles.bottomBar, { paddingBottom: padBottom }]}>
            <TouchableOpacity
              style={styles.bottomBtnPrimary}
              onPress={handleComplete}
              disabled={saving || exporting}
              activeOpacity={0.7}
            >
              <Ionicons name="checkmark-circle" size={18} color={colors.white} />
              <Text style={styles.bottomBtnPrimaryText}>Complete</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBtn}
              onPress={handleSharePdf}
              disabled={exporting}
              activeOpacity={0.7}
            >
              <Ionicons name="share-outline" size={18} color={colors.text.secondary} />
              <Text style={styles.bottomBtnText}>Export</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>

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
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalOpenBtn}
                onPress={handleOpenCamera}
                activeOpacity={0.7}
              >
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
    // SPT-250 polish — tighten the gap between the Edit/Review tabs and
    // the first "JOB" header. Top padding is intentionally below the
    // default screenPadding so the first overline sits closer to the
    // tab control.
    paddingTop: spacing.xs,
    paddingBottom: 0,
  },

  // SPT-236 follow-up — sheet header treatment matches OfficialQuoteScreen.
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
  // SPT-248 — linked-state card wrapper.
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

  // SPT-250 follow-up — shared subtle section header style. Same caps
  // overline as the original QUICK SCAN label, applied above JOB,
  // QUICK SCAN, and DETAILS to give the sheet body a clear rhythm.
  sectionHeaderLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  // SPT-250 — quick-scan camera shortcut row that now sits right under
  // the linked-job card (SPT-250 follow-up reorder).
  cameraShortcuts: {
    marginBottom: spacing.md,
  },
  // SPT-290 follow-up — ScrollView must allow overflow so the iOS chip
  // shadows can render outside the scroll clip rect (they were getting
  // cut off cleanly along the bottom edge otherwise).
  cameraShortcutsScroll: {
    overflow: 'visible',
  },
  cameraShortcutsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    // SPT-250 polish — no flexWrap; row scrolls horizontally instead.
    paddingRight: spacing.lg,
    // SPT-290 follow-up — tiny vertical padding so the chip drop-shadow
    // has room to render above and below without touching neighbours.
    paddingVertical: 4,
  },
  // SPT-290 — borderless chips with a tight per-chip drop-shadow so they
  // read as individual buttons. Standard shadows.sm (blur 8) bled the
  // halos of adjacent chips together into a horizontal band; tighter
  // blur 2 keeps each chip's shadow contained.
  cameraShortcutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.card,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  cameraShortcutText: {
    ...typography.captionBold,
    color: colors.text.primary,
  },

  // SPT-250 — bottom action bar mirrors EICRReviewScreen's old bar.
  // SPT-258 — paddingBottom is now an Animated.Value driven by
  // useKeyboard().meta.duration so the bar tracks the keyboard
  // frame-perfectly. The static 34pt home-indicator inset moved into
  // the Animated.Value's initial state.
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    backgroundColor: colors.bg.screen,
  },
  bottomBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  bottomBtnText: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  bottomBtnPrimary: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.payment,
    ...shadows.sm,
  },
  bottomBtnPrimaryText: {
    ...typography.labelSm,
    color: colors.white,
  },

  // Camera instruction modal
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.bg.overlay,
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
    // SPT-255 — primary CTAs are blue per CLAUDE.md; was colors.accent
    // (near-black on light) which violated the rule.
    backgroundColor: colors.payment,
    ...shadows.sm,
  },
  modalOpenText: {
    ...typography.button,
    color: colors.white,
  },

  // Analyzing overlay
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.bg.overlay,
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
