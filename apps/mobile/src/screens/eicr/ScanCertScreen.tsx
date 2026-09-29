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
import * as ImageManipulator from 'expo-image-manipulator';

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

// Apple VisionKit native document scanner — wraps VNDocumentCameraVC.
// Live edge outline + auto-crop + perspective + B&W enhancement, all
// built into Apple's UI. Same framework CamScanner uses on iOS.
// Primary path; CertCameraScreen is the fallback if this plugin
// failed to autolink.
let DocumentScanner: any = null;
try {
  DocumentScanner = require('react-native-document-scanner-plugin').default;
  console.log('[ScanCert] DocumentScanner (VisionKit) loaded');
} catch (e: any) {
  console.log('[ScanCert] DocumentScanner (VisionKit) require FAILED:', e?.message ?? e);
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

// SPT-340 follow-up — auto-clean wraps each captured/picked image
// through (1) detect document corners, (2) perspective-correct,
// (3) No Shadow enhancement. Wrapped in try/require so the screen
// still loads in builds without fast-opencv (degrades to raw image).
let autoDetectCorners: any = null;
let cropToQuad: any = null;
let applyFilter: any = null;
try {
  const crop = require('../../lib/cert-crop');
  autoDetectCorners = crop.autoDetectCorners;
  cropToQuad = crop.cropToQuad;
} catch {}
try {
  applyFilter = require('../../lib/cert-enhance').applyFilter;
} catch {}

// Compress a JPG so the upload doesn't time out. Targets ~2200px on
// the long edge (enough for 3x zoom on a 393pt display) and 0.85
// JPEG quality. Keeps text crisp while shrinking 5–8MB iPhone shots
// down to ~700KB-1.5MB.
async function shrinkForUpload(uri: string): Promise<string> {
  try {
    const r = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 2200 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
    );
    return r.uri;
  } catch (e: any) {
    console.warn('[ScanCert] shrinkForUpload failed, using original:', e?.message);
    return uri;
  }
}

async function cleanCertImage(uri: string): Promise<string> {
  let result = uri;
  if (autoDetectCorners && cropToQuad) {
    try {
      const auto = await autoDetectCorners(uri);
      if (auto?.corners) result = await cropToQuad(uri, auto.corners);
    } catch (e: any) {
      console.warn('[cleanCertImage] crop failed:', e?.message);
    }
  }
  if (applyFilter) {
    try {
      result = await applyFilter(result, 'no-shadow');
    } catch (e: any) {
      console.warn('[cleanCertImage] enhance failed:', e?.message);
    }
  }
  return result;
}
// SPT-339 — react-native-pdf-thumbnail rasterizes each PDF page to a
// JPG so we can render it in the editor canvas. Native module: falls
// back gracefully in Expo Go (we tell the user to use Take Photo
// instead, same as the document scanner fallback).
let PdfThumbnail: any = null;
try {
  PdfThumbnail = require('react-native-pdf-thumbnail').default;
} catch {
  console.log('[ScanCert] react-native-pdf-thumbnail not available');
}

type Stage = 'pick' | 'rasterizing' | 'uploading' | 'error';

export default function ScanCertScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [stage, setStage] = useState<Stage>('pick');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const handleCamera = async () => {
    // PRIMARY: react-native-document-scanner-plugin = Apple VisionKit's
    // native document scanner. Live yellow→green edge outline, auto-
    // crop, perspective correction, B&W enhancement — all native, no
    // custom OpenCV needed. Returns file URIs to already-processed
    // JPEG(s) that can go straight to upload.
    if (DocumentScanner) {
      try {
        console.log('[ScanCert] launching VisionKit document scanner');
        const result = await DocumentScanner.scanDocument({
          croppedImageQuality: 100,
          maxNumDocuments: 24,
        });
        console.log('[ScanCert] VisionKit returned status=', result?.status, 'pages=', result?.scannedImages?.length ?? 0);
        const scanned: string[] = result?.scannedImages ?? [];
        if (scanned.length === 0) return; // user cancelled
        // Diagnostic: log the actual file size + dims of each
        // VisionKit output so we can tell if quality loss is from
        // (a) our pipeline re-encoding, (b) VisionKit returning a
        // low-resolution image, or (c) display-time downsampling.
        for (let i = 0; i < scanned.length; i++) {
          try {
            const info = await FileSystem.getInfoAsync(scanned[i]);
            console.log(`[ScanCert] page ${i + 1} file size=`, (info as any).size, 'bytes');
          } catch {}
        }
        // VisionKit already cropped + perspective-corrected + enhanced.
        // Skip every step of our pipeline; upload the raw JPG bytes
        // unchanged so we have no re-encoding loss.
        await runPipeline(scanned, 'image', 'image/jpeg', { skipAutoClean: true });
        return;
      } catch (err: any) {
        console.warn('[ScanCert] VisionKit threw, falling back to CertCamera:', err?.message);
      }
    }

    // FALLBACK: custom camera (vision-camera). Used when plugin
    // didn't autolink, or threw. CertCameraScreen handles the
    // sim/no-camera case with a library picker.
    console.warn(
      '[ScanCert] FALLBACK to CertCamera (DocumentScanner =',
      DocumentScanner ? 'loaded but path was not taken' : 'NULL — require failed at load',
      ')',
    );
    //
    // The old react-native-document-scanner-plugin / ImagePicker
    // fallback path is below; CertCameraScreen falls back to the
    // same chain internally if vision-camera isn't linked.
    console.log('[ScanCert] handleCamera tapped — navigating to CertCamera');
    navigation.navigate('CertCamera', {
      onCaptured: async (uri: string) => {
        await runPipeline([uri], 'image', 'image/jpeg');
      },
    });
  };

  const handleLibrary = async () => {
    // SPT-338 — multi-select to match the scanner's multi-page output.
    // Photos picked in order become pages in that order.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 24,
      orderedSelection: true,
      quality: 0.5,
    });
    if (result.canceled || !result.assets?.length) return;
    const uris = result.assets.map((a) => a.uri);
    const mime = result.assets[0].mimeType ?? 'image/jpeg';
    await runPipeline(uris, 'image', mime);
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
      multiple: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const assets = result.assets;
    // If any asset is a PDF, the whole batch is treated as PDF source
    // (one PDF per cert template — mixing PDFs and loose images in a
    // single template isn't supported yet; we'd need to rasterize the
    // PDF pages first to merge their preview with the loose images,
    // and that's a separate flow).
    const anyPdf = assets.some((a) => a.mimeType === 'application/pdf');
    if (anyPdf && assets.length > 1) {
      Alert.alert(
        'One PDF at a time',
        'Pick a single PDF, or pick multiple images. Mixing them in one cert needs the upcoming PDF-page-rasterize flow.',
      );
      return;
    }
    const kind: 'image' | 'pdf' = anyPdf ? 'pdf' : 'image';
    const uris = assets.map((a) => a.uri);
    const mime = assets[0].mimeType ?? (anyPdf ? 'application/pdf' : 'image/jpeg');
    await runPipeline(uris, kind, mime);
  };

  const runPipeline = async (
    localUris: string[],
    sourceKind: 'image' | 'pdf',
    mimeType: string,
    opts?: { skipAutoClean?: boolean; postFilter?: string },
  ) => {
    if (!user?.id) {
      Alert.alert('Sign in required', 'Sign in to scan a cert.');
      return;
    }
    if (localUris.length === 0) return;
    try {
      setErrorMsg(null);
      setPreviewUri(sourceKind === 'image' ? localUris[0] : null);

      const templateId = generateUUID();

      // ── PDF source ─────────────────────────────────────────────────
      // SPT-339 — rasterize each page so the editor canvas has an
      // image to render. Keep the original PDF in Storage so export
      // can copy its vector pages and overlay form widgets on top.
      let pageImageUris: string[] = [];
      let originalPdfPath: string | null = null;
      let originalPdfLocalUri: string | null = null;

      if (sourceKind === 'pdf') {
        if (!PdfThumbnail) {
          throw new Error(
            'PDF rasterizer not available in Expo Go. Use Take Photo or rebuild the dev client.',
          );
        }
        setStage('rasterizing');
        const thumbs = await PdfThumbnail.generateAllPages(localUris[0], 80);
        if (!thumbs?.length) throw new Error('PDF has no pages');
        pageImageUris = thumbs.map((t: any) => t.uri);
        originalPdfLocalUri = localUris[0];
      } else {
        pageImageUris = localUris;
      }

      // Image processing. Two paths:
      // 1. Raw camera capture / library photo → full pipeline
      //    (detect → crop → No Shadow).
      // 2. VisionKit output → already cropped, just run a
      //    color-preserving sharpening pass (postFilter).
      if (sourceKind === 'image' && !opts?.skipAutoClean) {
        setStage('rasterizing');
        const cleaned: string[] = [];
        for (const uri of pageImageUris) {
          cleaned.push(await cleanCertImage(uri));
        }
        pageImageUris = cleaned;
      } else if (sourceKind === 'image' && opts?.postFilter && applyFilter) {
        setStage('rasterizing');
        const sharpened: string[] = [];
        for (const uri of pageImageUris) {
          try {
            sharpened.push(await applyFilter(uri, opts.postFilter));
          } catch (e: any) {
            console.warn('[ScanCert] postFilter failed:', e?.message);
            sharpened.push(uri);
          }
        }
        pageImageUris = sharpened;
      }

      // Resize + recompress before upload so the network request
      // doesn't time out on 4G. VisionKit at full sensor produces
      // 5-10 MB JPGs; we target ~2200px / quality 0.85 (~700KB-1.5MB).
      if (sourceKind === 'image') {
        const shrunk: string[] = [];
        for (let i = 0; i < pageImageUris.length; i++) {
          const before = await FileSystem.getInfoAsync(pageImageUris[i]);
          const out = await shrinkForUpload(pageImageUris[i]);
          const after = await FileSystem.getInfoAsync(out);
          console.log(
            `[ScanCert] page ${i + 1}: ${(before as any).size}B → ${(after as any).size}B`,
          );
          shrunk.push(out);
        }
        pageImageUris = shrunk;
      }

      setStage('uploading');
      const contentType = 'image/jpeg';

      // SPT-338 — upload one Storage object per page (always JPG;
      // PDF source pages are rasterized to JPG above).
      const sourcePaths: string[] = [];
      for (let i = 0; i < pageImageUris.length; i++) {
        const uri = pageImageUris[i];
        const path = `${user.id}/${templateId}/page_${String(i).padStart(3, '0')}.jpg`;
        const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
        const bytes = decodeBase64(base64);
        const { error: upErr } = await supabase.storage
          .from('cert-templates')
          .upload(path, bytes, { contentType, upsert: false });
        if (upErr) throw new Error(`Upload failed (page ${i + 1}): ${upErr.message}`);
        sourcePaths.push(path);
      }

      // SPT-339 — upload the original PDF alongside the rasterized
      // images so the exporter can use it as the page base later.
      if (originalPdfLocalUri) {
        originalPdfPath = `${user.id}/${templateId}/original.pdf`;
        const b64 = await FileSystem.readAsStringAsync(originalPdfLocalUri, { encoding: 'base64' });
        const { error: pdfErr } = await supabase.storage
          .from('cert-templates')
          .upload(originalPdfPath, decodeBase64(b64), {
            contentType: 'application/pdf',
            upsert: false,
          });
        if (pdfErr) throw new Error(`PDF upload failed: ${pdfErr.message}`);
      }

      const { error: insErr } = await supabase.from('cert_templates').insert({
        id: templateId,
        electrician_id: user.id,
        name: defaultName(sourceKind),
        source_path: sourcePaths[0],
        source_paths: sourcePaths,
        source_kind: sourceKind,
        original_pdf_path: originalPdfPath,
        fields: { fields: [], tables: [] },
      });
      if (insErr) throw new Error(`Could not save template row: ${insErr.message}`);

      navigation.replace('CertEditor', {
        templateId,
        templateName: defaultName(sourceKind),
        sourceUris: pageImageUris,
        originalPdfUri: originalPdfLocalUri,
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

      {(stage === 'rasterizing' || stage === 'uploading') && (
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
            {stage === 'rasterizing' ? 'Reading the PDF…' : 'Uploading your cert…'}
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
