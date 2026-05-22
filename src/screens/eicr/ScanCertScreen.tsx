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
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, Button } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateUUID } from '../../lib/utils';
import { unwrapInvokeError } from '../../lib/invoke-errors';

type ExtractedField = {
  key: string;
  label: string;
  hint?: string | null;
  type: 'text' | 'date' | 'number' | 'checkbox' | 'signature';
  position?: { x: number; y: number; w: number; h: number } | null;
};

type Stage = 'pick' | 'uploading' | 'extracting' | 'done' | 'error';

export default function ScanCertScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [stage, setStage] = useState<Stage>('pick');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [fields, setFields] = useState<ExtractedField[] | null>(null);

  const handleCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access needed', 'Allow camera access in Settings to scan a cert.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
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
      setStage('uploading');

      const templateId = generateUUID();
      const ext = sourceKind === 'pdf' ? 'pdf' : (mimeType.split('/')[1] || 'jpg');
      const sourcePath = `${user.id}/${templateId}/source.${ext}`;

      // Read the file into a binary blob the supabase-js client can
      // upload. expo-file-system's readAsStringAsync(base64) is the
      // path-friendly option for this environment.
      // expo-file-system v19 moved the EncodingType enum out of the
      // top-level export; the string literal 'base64' is still accepted
      // by ReadingOptions.encoding and is forward-compatible.
      const base64 = await FileSystem.readAsStringAsync(localUri, {
        encoding: 'base64',
      });
      const bytes = decodeBase64(base64);

      const { error: upErr } = await supabase.storage
        .from('cert-templates')
        .upload(sourcePath, bytes, { contentType: mimeType, upsert: false });
      if (upErr) {
        throw new Error(`Upload failed: ${upErr.message}`);
      }

      const { error: insErr } = await supabase.from('cert_templates').insert({
        id: templateId,
        electrician_id: user.id,
        name: defaultName(sourceKind),
        source_path: sourcePath,
        source_kind: sourceKind,
        fields: [],
      });
      if (insErr) {
        throw new Error(`Could not save template row: ${insErr.message}`);
      }

      setStage('extracting');
      const { data: extractRes, error: exErr } = await supabase.functions.invoke(
        'extract-cert-fields',
        {
          body: {
            electrician_id: user.id,
            template_id: templateId,
            source_path: sourcePath,
          },
        },
      );
      if (exErr) {
        // SPT-75 pattern — supabase-js wraps real edge-function errors
        // behind a generic "non-2xx" message. Unwrap to see what the
        // server actually said. Also log the raw error so we can see
        // the response status + body in Metro when JSON parse fails.
        console.warn('[ScanCert] raw invoke error:', JSON.stringify(exErr, null, 2));
        const detail = await unwrapInvokeError(exErr);
        const res: any = (exErr as any)?.context?.response;
        let rawText = '';
        if (res?.clone) {
          try {
            rawText = await res.clone().text();
            console.warn('[ScanCert] edge fn raw response body:', rawText);
          } catch {}
        }
        throw new Error(
          detail !== 'Edge Function returned a non-2xx status code'
            ? detail
            : (rawText
                ? `Edge fn: ${rawText.slice(0, 200)}`
                : 'AI extraction failed (unknown server error)'),
        );
      }
      const extracted = (extractRes as { fields?: ExtractedField[] })?.fields ?? [];
      setFields(extracted);
      setStage('done');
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
              icon="camera"
              title="Take Photo"
              subtitle="Snap a paper cert"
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

      {(stage === 'uploading' || stage === 'extracting') && (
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
            {stage === 'uploading' ? 'Uploading your cert…' : 'AI is reading the form…'}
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

      {stage === 'done' && (
        <ScrollView contentContainerStyle={styles.resultRoot}>
          {previewUri && (
            <Image
              source={{ uri: previewUri }}
              style={styles.resultPreview}
              resizeMode="contain"
            />
          )}
          <Text style={styles.resultTitle}>
            AI extracted {fields?.length ?? 0} fillable region{fields?.length === 1 ? '' : 's'}
          </Text>
          <Text style={styles.resultSub}>
            Review the list below. Next step: voice / manual fill (coming in the next ticket commit).
          </Text>
          <View style={styles.fieldList}>
            {(fields ?? []).map((f, i) => (
              <View key={`${f.key}-${i}`} style={styles.fieldRow}>
                <View style={styles.fieldHeader}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <View style={styles.fieldTypePill}>
                    <Text style={styles.fieldTypePillText}>{f.type}</Text>
                  </View>
                </View>
                <Text style={styles.fieldMeta}>
                  key: {f.key}
                  {f.hint ? `   ·   hint: ${f.hint}` : ''}
                </Text>
              </View>
            ))}
          </View>
          <Button title="Done" onPress={() => navigation.goBack()} variant="payment" />
        </ScrollView>
      )}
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
