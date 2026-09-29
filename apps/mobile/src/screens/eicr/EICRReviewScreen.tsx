import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StackActions } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenHeader } from '../../components/ui';
import { EICRCertificate } from '../../types/eicr';
import { saveEICRCertificate } from '../../lib/eicr-storage';
import { shareCertificatePdf } from '../../lib/eicr-pdf';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import { useAuth } from '../../contexts/AuthContext';
import { useKeyboard } from '../../hooks/useKeyboardVisible';
import EICRFormBody from './EICRFormBody';

// SPT-250 — the cert form body has been extracted into EICRFormBody so
// EICRSectionHubScreen can render the same form inline (one sheet, no
// stacked sheets). EICRReviewScreen is now a thin shell that hosts the
// form body inside a ScreenHeader-wrapped scroll, plus the
// Save / Complete / Export bar.
//
// Kept for backwards compatibility: this screen is still reachable via
// global search (lib/global-search-actions.ts) and any deep links that
// haven't been retargeted to the cert hub yet.

export default function EICRReviewScreen({ navigation, route }: { navigation: any; route: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // SPT-246 follow-up - the cert hub is registered under TWO route
  // names: `EICRSectionHub` (slide-from-right edit path from the Certs
  // list) and `NewCertificate` (pageSheet from the Home/FAB +Create
  // path). `popTo('EICRSectionHub')` PUSHES a fresh screen when no
  // such route exists on the stack (React Navigation behaviour), which
  // double-stacks the cert hub on top of the NewCertificate sheet.
  // Pick whichever hub route is actually on the stack and popTo that.
  const popToCertHub = (updatedCert: EICRCertificate) => {
    const state = navigation.getState?.();
    const hub = state?.routes?.find?.(
      (r: any) => r.name === 'EICRSectionHub' || r.name === 'NewCertificate',
    );
    if (hub) {
      navigation.dispatch(
        StackActions.popTo(hub.name, { updatedCertificate: updatedCert }),
      );
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const { user } = useAuth();
  const initialCert = route.params?.certificate as EICRCertificate;
  const scrollToSection = route.params?.scrollToSection as string | undefined;
  const [cert, setCert] = useState<EICRCertificate>({
    ...initialCert,
    circuits: initialCert.circuits || [],
    observations: initialCert.observations || [],
    inspectionOutcomes: initialCert.inspectionOutcomes || {},
    overallCondition: initialCert.overallCondition,
  });
  const certType = cert.certificateType ?? 'eicr';
  const certLabel = CERTIFICATE_TYPE_INFO[certType]?.shortLabel ?? 'EICR';
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  // SPT-56 — shared hook handles the Keyboard.addListener boilerplate.
  // SPT-258 — bar rides the keyboard via Animated.Value + meta.duration.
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

  const scrollViewRef = useRef<ScrollView>(null);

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
      popToCertHub(cert);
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

      popToCertHub(cert);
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader
        title={`${certLabel} Review`}
        onBack={() => popToCertHub(cert)}
      />

      {/* SPT-56 — outer KAV handles lifting the bottom bar when the
          keyboard appears. */}
      {/* SPT-258 — KeyboardAvoidingView removed; the bar's animated
          paddingBottom + ScrollView inset adjust handles everything.
          KAV doubled the lift on iOS 26. */}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <EICRFormBody
            cert={cert}
            setCert={setCert}
            scrollToSection={scrollToSection}
            scrollViewRef={scrollViewRef}
            // SPT-304 — match EICRSectionHubScreen's locking behavior. A
            // completed cert must render read-only here too, otherwise
            // Review (still reachable via global search) becomes a side
            // door around the lock that SPT-291 put in place.
            locked={cert.status === 'completed'}
          />

          {/* SPT-230 - Collapse when keyboard is up: bottom bar lifts
              above the keyboard and the outer KAV padding plus auto-adjust
              inset already give the focused field enough room. */}
          <View style={{ height: keyboardUp ? spacing.lg : 90 }} />
        </ScrollView>

        {/* Bottom action bar — SPT-258: rides the keyboard via an
            Animated.Value piped from useKeyboard().meta.duration so the
            bar tracks the keyboard frame-perfectly instead of snapping
            when paddingBottom flips. */}
        <Animated.View style={[styles.bottomBar, { paddingBottom: padBottom }]}>
          <TouchableOpacity
            style={styles.bottomBtn}
            onPress={handleSaveDraft}
            disabled={saving}
            activeOpacity={0.7}
           accessibilityRole="button">
            <Ionicons name="save-outline" size={18} color={colors.text.secondary} />
            <Text style={styles.bottomBtnText}>Save</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.bottomBtnPrimary}
            onPress={handleComplete}
            disabled={saving || exporting}
            activeOpacity={0.7}
           accessibilityRole="button">
            <Ionicons name="checkmark-circle" size={18} color={colors.white} />
            <Text style={styles.bottomBtnPrimaryText}>Complete</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.bottomBtn}
            onPress={handleSharePdf}
            disabled={exporting}
            activeOpacity={0.7}
           accessibilityRole="button">
            <Ionicons name="share-outline" size={18} color={colors.text.secondary} />
            <Text style={styles.bottomBtnText}>Export</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
  },
  // SPT-258 — paddingBottom is now driven by an Animated.Value (see
  // padBottom in the component). The static 34pt home-indicator inset
  // moved into the Animated.Value's initial state.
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
});
