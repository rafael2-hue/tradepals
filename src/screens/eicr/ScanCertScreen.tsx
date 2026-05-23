/**
 * SPT-323 — ScanCertScreen.
 *
 * Phase-1 minimal end-to-end test surface for the cert-template pivot
 * (SPT-328). Two pick paths:
 *   - "Take Photo"     → expo-image-picker camera launch
 *   - "Pick from Files" → expo-document-picker (PDF or image)
 *
 * Once the user picks a source, the screen:
 *   1. Pre-generates a template_id (UUID)
 *   2. Uploads the file to Supabase Storage at
 *      <electrician_id>/<template_id>/source.<ext>
 *   3. Inserts a row in cert_templates pointing at that path
 *   4. Invokes extract-cert-fields edge function
 *   5. Renders the returned field schema as a read-only list
 *
 * Step 5 in this version is intentionally bare-bones — it's the
 * sanity-check surface so the user can eyeball whether Gemini is
 * extracting reasonable fields before we sink time into the
 * editable FillCertScreen (step 4 of SPT-323's phase plan).
 */

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
// expo-file-system v19 moved the read/write helpers behind a /legacy
// import. The top-level export still exposes them but throws at
// runtime ("readAsStringAsync ... is deprecated"). The /legacy path
// keeps the same call shape working until we migrate to the new
// File/Directory class-based API.
import * as FileSystem from 'expo-file-system/legacy';

// SPT-323 — expo-document-picker is a native module added in this
// ticket. In Expo Go (or any build that predates the prebuild +
// Xcode rebuild) the native side isn't registered yet, so the
// require throws "Cannot find native module 'ExpoDocumentPicker'".
// Lazy-require + null fallback so the screen still works via the
// Camera / Library pickers until the next native rebuild lands.
let DocumentPicker: typeof import('expo-document-picker') | null = null;
try {
  DocumentPicker = require('expo-document-picker');
} catch (e) {
  console.log('[ScanCert] expo-document-picker not available in this build');
}

// SPT-323 — native iOS document scanner (VisionKit / VNDocumentCameraVC).
// Auto edge-detect + perspective correction + colour/B&W enhancement +
// multi-page in one session. Falls back to plain camera pick in Expo Go.
let DocumentScanner: any = null;
try {
  DocumentScanner = require('react-native-document-scanner-plugin').default;
} catch (e) {
  console.log('[ScanCert] react-native-document-scanner-plugin not available in this build');
}

import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, Button } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateUUID } from '../../lib/utils';
import { imageToPdf } from '../../lib/cert-template-pdf';

type Stage = 'pick' | 'converting' | 'uploading' | 'error';

export default function ScanCertScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [stage, setStage] = useState<Stage>('pick');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const handleCamera = async () => {
    // SPT-323 — primary scan path uses iOS VisionKit's native document
    // scanner: auto corners + perspective correction + colour/B&W
    // enhancement + multi-page. Falls back to the plain ImagePicker
    // camera in Expo Go (where the native module isn't registered).
    if (DocumentScanner) {
      try {
        const result = await DocumentScanner.scanDocument({
          croppedImageQuality: 90,
          maxNumDocuments: 1,
        });
        const scanned: string[] = result?.scannedImages ?? [];
        if (!scanned.length) return; // user cancelled
        // v1: take the first scanned page. Multi-page support is a
        // follow-up (SPT-338 — would feed all pages into a multi-page
        // template). For now, additional pages are silently dropped.
        await runPipeline(scanned[0], 'image', 'image/jpeg');
        return;
      } catch (err: any) {
        console.warn('[ScanCert] document scanner failed, falling back:', err?.message);
        // Drop through to the plain camera below.
      }
    }

    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access needed', 'Allow camera access in Settings to scan a cert.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    await runPipeline(asset.uri, 'image', asset.mimeType ?? 'image/jpeg');
  };

  const handleLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      // SPT-323 — keep upload light (was 0.85). Gemini Vision handles
      // 0.5-quality JPEGs just as well for label extraction, and the
      // round-trip + extraction latency drops 3-4× vs full quality.
      quality: 0.5,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    await runPipeline(asset.uri, 'image', asset.mimeType ?? 'image/jpeg');
  };

  const handleFile = async () => {
    if (!DocumentPicker) {
      Alert.alert(
        'PDF picker not available yet',
        'PDF file picking needs the next native rebuild. For now, use Take Photo or Pick from Library — both work with any screenshot or photo.',
      );
      return;
    }
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const kind: 'image' | 'pdf' = asset.mimeType === 'application/pdf' ? 'pdf' : 'image';
    await runPipeline(asset.uri, kind, asset.mimeType ?? 'application/octet-stream');
  };

  const runPipeline = async (
    localUri: string,
    sourceKind: 'image' | 'pdf',
    mimeType: string,
  ) => {
    if (!user?.id) {
      Alert.alert('Sign in required', 'Sign in to scan a cert.');
      return;
    }
    try {
      setErrorMsg(null);
      setPreviewUri(sourceKind === 'image' ? localUri : null);

      // SPT-323 — convert image -> single-page PDF up front, so the
      // canonical source we store + render is always a PDF. PDFs from
      // the document picker skip the conversion step.
      let pdfLocalUri = localUri;
      let displayUri = localUri;
      if (sourceKind === 'image') {
        setStage('converting');
        try {
          pdfLocalUri = await imageToPdf({
            imageUri: localUri,
            title: defaultName('pdf'),
          });
        } catch (err: any) {
          console.warn('[ScanCert] image->pdf failed, will upload as image:', err?.message);
          pdfLocalUri = localUri;
        }
      }

      setStage('uploading');
      const templateId = generateUUID();
      // The canvas (TemplateBuilder + FillCert) renders from the
      // ORIGINAL image so the user can see the cert in colour with
      // good rendering performance. The PDF is what we ship.
      const storedKind: 'image' | 'pdf' = pdfLocalUri.endsWith('.pdf') ? 'pdf' : sourceKind;
      const ext = storedKind === 'pdf' ? 'pdf' : (mimeType.split('/')[1] || 'jpg');
      const sourcePath = `${user.id}/${templateId}/source.${ext}`;

      const base64 = await FileSystem.readAsStringAsync(pdfLocalUri, {
        encoding: 'base64',
      });
      const bytes = decodeBase64(base64);

      const { error: upErr } = await supabase.storage
        .from('cert-templates')
        .upload(sourcePath, bytes, {
          contentType: storedKind === 'pdf' ? 'application/pdf' : mimeType,
          upsert: false,
        });
      if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

      const { error: insErr } = await supabase.from('cert_templates').insert({
        id: templateId,
        electrician_id: user.id,
        name: defaultName(storedKind),
        source_path: sourcePath,
        source_kind: storedKind,
        fields: { fields: [], tables: [] },
      });
      if (insErr) throw new Error(`Could not save template row: ${insErr.message}`);

      // SPT-323 phase B — unified CertEditor: tap-to-drop boxes, type
      // immediately, drag, export. Single editing surface replacing
      // the previous TemplateBuilder -> FillCert two-step flow.
      navigation.replace('CertEditor', {
        templateId,
        templateName: defaultName(storedKind),
        sourceUri: displayUri,
      });
    } catch (err: any) {
      console.error('[ScanCert] pipeline failed:', err);
      setErrorMsg(err.message || String(err));
      setStage('error');
    }
  };

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Scan a cert" onBack={() => navigation.goBack()} />

      {stage === 'pick' && (
        <ScrollView contentContainerStyle={styles.pickRoot}>
          <Text style={styles.pickHeadline}>Add your cert</Text>
          <Text style={styles.pickSub}>
            Upload a photo or PDF of an official cert you'd like to fill digitally. AI
            will detect every fillable region so you can voice-fill or tap-to-type it.
          </Text>

          <View style={styles.pickActions}>
            <PickAction
              icon="scan"
              title="Scan a cert"
              subtitle="Auto-crop + perspective + B&W enhance"
              onPress={handleCamera}
              colors={colors}
              styles={styles}
            />
            <PickAction
              icon="images"
              title="Pick from Library"
              subtitle="Photo from your camera roll"
              onPress={handleLibrary}
              colors={colors}
              styles={styles}
            />
            <PickAction
              icon="document"
              title="Pick a File"
              subtitle="PDF cert from Files"
              onPress={handleFile}
              colors={colors}
              styles={styles}
            />
          </View>
        </ScrollView>
      )}

      {(stage === 'converting' || stage === 'uploading') && (
        <View style={styles.busyRoot}>
          {previewUri && (
            <Image
              source={{ uri: previewUri }}
              style={styles.busyPreview}
              resizeMode="contain"
            />
          )}
          <ActivityIndicator size="large" color={colors.payment} style={{ marginTop: spacing.lg }} />
          <Text style={styles.busyLabel}>
            {stage === 'converting' ? 'Converting to PDF…' : 'Uploading your cert…'}
          </Text>
        </View>
      )}

      {stage === 'error' && (
        <View style={styles.errorRoot}>
          <Ionicons name="warning-outline" size={48} color={colors.status.error} />
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorBody}>{errorMsg}</Text>
          <Button title="Try again" onPress={() => setStage('pick')} variant="payment" />
        </View>
      )}

      {/* SPT-323 — 'done' stage removed; we navigation.replace into
          FillCertScreen as soon as extraction succeeds. */}
    </ScreenContainer>
  );
}

function PickAction({
  icon,
  title,
  subtitle,
  onPress,
  colors,
  styles,
}: {
  icon: any;
  title: string;
  subtitle: string;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <TouchableOpacity style={styles.pickCard} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <View style={styles.pickIconCircle}>
        <Ionicons name={icon} size={22} color={colors.text.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.pickCardTitle}>{title}</Text>
        <Text style={styles.pickCardSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
    </TouchableOpacity>
  );
}

function defaultName(kind: 'image' | 'pdf'): string {
  const stamp = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `Scanned cert (${kind === 'pdf' ? 'PDF' : 'photo'}) — ${stamp}`;
}

// Minimal base64 -> Uint8Array (avoids pulling in a Buffer polyfill).
function decodeBase64(b64: string): Uint8Array {
  const bin = globalThis.atob ? globalThis.atob(b64) : decodeAtob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeAtob(b64: string): string {
  // React Native ships atob, but type definitions sometimes miss it.
  // Cast falls through to global; this fallback never runs in practice.
  return (globalThis as any).atob(b64);
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    pickRoot: {
      padding: layout.screenPadding,
      paddingBottom: spacing.xxxl,
    },
    pickHeadline: {
      ...typography.h2,
      color: colors.text.primary,
      marginBottom: spacing.xs,
    },
    pickSub: {
      ...typography.body,
      color: colors.text.secondary,
      marginBottom: spacing.lg,
    },
    pickActions: {
      gap: spacing.sm,
    },
    pickCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.bg.card,
      ...shadows.sm,
    },
    pickIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pickCardTitle: {
      ...typography.label,
      color: colors.text.primary,
    },
    pickCardSub: {
      ...typography.caption,
      color: colors.text.secondary,
      marginTop: 2,
    },
    busyRoot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: layout.screenPadding,
    },
    busyPreview: {
      width: 200,
      height: 280,
      borderRadius: radii.md,
      backgroundColor: colors.bg.input,
    },
    busyLabel: {
      ...typography.body,
      color: colors.text.secondary,
      marginTop: spacing.md,
    },
    errorRoot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: layout.screenPadding,
      gap: spacing.md,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    errorBody: {
      ...typography.body,
      color: colors.text.secondary,
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    resultRoot: {
      padding: layout.screenPadding,
      paddingBottom: spacing.xxxl,
    },
    resultPreview: {
      width: '100%',
      height: 240,
      borderRadius: radii.md,
      backgroundColor: colors.bg.input,
      marginBottom: spacing.md,
    },
    resultTitle: {
      ...typography.h2,
      color: colors.text.primary,
      marginBottom: spacing.xs,
    },
    resultSub: {
      ...typography.body,
      color: colors.text.secondary,
      marginBottom: spacing.lg,
    },
    fieldList: {
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    fieldRow: {
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.bg.card,
      ...shadows.sm,
    },
    fieldHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    fieldLabel: {
      ...typography.label,
      color: colors.text.primary,
      flex: 1,
    },
    fieldTypePill: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.sm,
      backgroundColor: colors.bg.input,
    },
    fieldTypePillText: {
      ...typography.caption,
      color: colors.text.secondary,
    },
    fieldMeta: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 4,
    },
  });
