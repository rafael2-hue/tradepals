/**
 * SPT-323 — FillCertScreen (overlay mode).
 *
 * The source cert image is the canvas; input boxes are absolutely
 * positioned ON TOP of it at the coordinates Gemini detected. The
 * electrician types directly into the fields where they'd write on
 * paper — no separate form view, no field list.
 *
 * If a field has no detected position (older extractions, or AI
 * couldn't locate it), it falls into a "below the image" section so
 * nothing gets lost. Tables use rowPositions divided across columns;
 * if rowPositions are missing they also fall through to the list mode.
 *
 * Autosaves every ~700ms to cert_template_fills. Export PDF flattens
 * the image + typed values into a sharable A4 PDF.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, Button } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateUUID } from '../../lib/utils';
import { exportFilledCertPdf } from '../../lib/cert-template-pdf';
import { parseVoiceTranscript } from '../../lib/cert-template-voice-fill';
import {
  CertField,
  CertFieldType,
  CertFillValues,
  CertPosition,
  CertScalarValue,
  CertTable,
  emptyFillValues,
} from '../../types/cert-template';

type RouteParams = {
  templateId: string;
  templateName: string;
  sourceUri: string;
  fields: CertField[];
  tables: CertTable[];
  existingFillId?: string;
  existingValues?: CertFillValues;
};

const SCREEN_W = Dimensions.get('window').width;

export default function FillCertScreen({ route, navigation }: { route: any; navigation: any }) {
  const { templateId, templateName, sourceUri, fields, tables, existingFillId, existingValues } =
    route.params as RouteParams;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [values, setValues] = useState<CertFillValues>(existingValues ?? emptyFillValues());
  const [fillId, setFillId] = useState<string | null>(existingFillId ?? null);
  const [exporting, setExporting] = useState(false);
  // SPT-336 — voice fill modal state.
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceParsing, setVoiceParsing] = useState(false);
  // Discovered from the source asset so we can scale the overlay-input
  // coordinates to actual on-screen pixels. Default ~A4 portrait while
  // the natural size resolves.
  const [imgAspect, setImgAspect] = useState<number>(1 / 1.414);

  useEffect(() => {
    Image.getSize(
      sourceUri,
      (w, h) => {
        // Image.getSize occasionally returns 0/NaN for cached / EXIF-
        // rotated images. NaN propagates to imgHeight and absolute-
        // positioned overlays pass it to native, which crashes the
        // iOS bridge ("Malformed calls from JS: field sizes are
        // different"). Guard against it.
        if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
          return;
        }
        const aspect = h / w;
        // Flip EXIF-reported landscape to portrait (most certs).
        setImgAspect(aspect < 1 ? 1 / aspect : aspect);
      },
      () => {},
    );
  }, [sourceUri]);

  const imgHeight = SCREEN_W * imgAspect;

  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Create the fill row up-front (same pattern as the old form version).
  useEffect(() => {
    if (fillId || !user?.id) return;
    const id = generateUUID();
    supabase
      .from('cert_template_fills')
      .insert({
        id,
        template_id: templateId,
        electrician_id: user.id,
        values: emptyFillValues(),
        status: 'in_progress',
      })
      .then(({ error }) => {
        if (error) {
          console.warn('[FillCert] create fill failed:', error.message);
          return;
        }
        setFillId(id);
      });
  }, [fillId, user?.id, templateId]);

  // Autosave.
  useEffect(() => {
    if (!fillId) return;
    const t = setTimeout(() => {
      supabase
        .from('cert_template_fills')
        .update({ values: valuesRef.current })
        .eq('id', fillId)
        .then(({ error }) => {
          if (error) console.warn('[FillCert] autosave failed:', error.message);
        });
    }, 700);
    return () => clearTimeout(t);
  }, [values, fillId]);

  const setFieldValue = (key: string, value: CertScalarValue) => {
    setValues((prev) => ({ ...prev, fields: { ...prev.fields, [key]: value } }));
  };

  const setTableCell = (
    tableKey: string,
    rowIdx: number,
    colKey: string,
    value: CertScalarValue,
  ) => {
    setValues((prev) => {
      const rows = [...(prev.tables[tableKey] ?? [])];
      while (rows.length <= rowIdx) rows.push({});
      rows[rowIdx] = { ...rows[rowIdx], [colKey]: value };
      return { ...prev, tables: { ...prev.tables, [tableKey]: rows } };
    });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportFilledCertPdf({
        templateName,
        sourceUri,
        fields,
        tables,
        values,
      });
    } catch (err: any) {
      Alert.alert('Export failed', err?.message ?? 'Unknown error');
    } finally {
      setExporting(false);
    }
  };

  // SPT-336 — apply a dictated transcript. Gemini routes the speech to
  // the right field keys; we merge those values into state.
  const handleApplyVoice = async () => {
    if (!voiceTranscript.trim()) {
      setVoiceOpen(false);
      return;
    }
    setVoiceParsing(true);
    try {
      const parsed = await parseVoiceTranscript({
        transcript: voiceTranscript,
        fields,
        tables,
      });
      const fieldsFilled = Object.keys(parsed.fields).length;
      const rowsFilled = Object.values(parsed.tables).reduce(
        (acc, rows) => acc + rows.length,
        0,
      );
      setValues((prev) => {
        const next: CertFillValues = {
          fields: { ...prev.fields },
          tables: { ...prev.tables },
        };
        for (const [k, v] of Object.entries(parsed.fields)) {
          // Coerce checkbox strings ("true"/"false") back to booleans.
          const fieldDef = fields.find((f) => f.key === k);
          if (fieldDef?.type === 'checkbox') {
            next.fields[k] = v === 'true';
          } else if (fieldDef?.type === 'number') {
            const n = parseFloat(v);
            next.fields[k] = Number.isFinite(n) ? n : v;
          } else {
            next.fields[k] = v;
          }
        }
        for (const [tableKey, rows] of Object.entries(parsed.tables)) {
          const existing = next.tables[tableKey] ?? [];
          const merged = [...existing];
          rows.forEach((row, idx) => {
            const targetIdx = idx; // 1-indexed in the prompt -> 0-indexed here
            while (merged.length <= targetIdx) merged.push({});
            const tableDef = tables.find((t) => t.key === tableKey);
            const coerced: Record<string, CertScalarValue> = { ...merged[targetIdx] };
            for (const [colKey, colVal] of Object.entries(row)) {
              const colDef = tableDef?.columns.find((c) => c.key === colKey);
              if (colDef?.type === 'checkbox') {
                coerced[colKey] = colVal === 'true';
              } else if (colDef?.type === 'number') {
                const n = parseFloat(colVal);
                coerced[colKey] = Number.isFinite(n) ? n : colVal;
              } else {
                coerced[colKey] = colVal;
              }
            }
            merged[targetIdx] = coerced;
          });
          next.tables[tableKey] = merged;
        }
        return next;
      });
      setVoiceOpen(false);
      setVoiceTranscript('');
      if (fieldsFilled + rowsFilled === 0) {
        Alert.alert(
          'Nothing matched',
          'AI couldn\'t map your speech to any of the fields on this template. Try naming the labels more directly (e.g. "installation address Main Road 12").',
        );
      }
    } catch (err: any) {
      Alert.alert('Voice fill failed', err?.message ?? 'Unknown error');
    } finally {
      setVoiceParsing(false);
    }
  };

  // Split fields into "overlaid on image" vs "no position — render
  // below" so nothing the AI extracted gets lost when position
  // detection is partial.
  const overlaidFields = fields.filter((f) => isValidPos(f.position));
  const unpositionedFields = fields.filter((f) => !isValidPos(f.position));

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title={templateName} onBack={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* SPT-323 — inner ScrollView gets iOS pinch-zoom by setting
            maximumZoomScale. The canvas + overlay inputs all live
            inside, so they scale together — pinching out makes
            tiny circuit-row inputs into easy tap targets. The outer
            ScrollView above handles vertical scrolling between the
            canvas and the fallback fields below. */}
        <ScrollView
          style={{ width: SCREEN_W, height: imgHeight }}
          contentContainerStyle={{ width: SCREEN_W, height: imgHeight }}
          maximumZoomScale={4}
          minimumZoomScale={1}
          bouncesZoom
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          pinchGestureEnabled
          scrollEnabled
        >
          <View style={[styles.canvas, { width: SCREEN_W, height: imgHeight }]}>
            <Image
              source={{ uri: sourceUri }}
              style={StyleSheet.absoluteFillObject}
              resizeMode="contain"
            />

            {overlaidFields.map((f) => (
              <OverlayInput
                key={f.key}
                field={f}
                value={values.fields[f.key]}
                onChange={(v) => setFieldValue(f.key, v)}
                imgWidth={SCREEN_W}
                imgHeight={imgHeight}
                colors={colors}
              />
            ))}

            {tables.map((t) =>
              (t.rowPositions ?? []).map((rowPos, rowIdx) =>
                t.columns.map((c, colIdx) => {
                  const cellPos = sliceRow(rowPos, colIdx, t.columns.length);
                  return (
                    <OverlayInput
                      key={`${t.key}-${rowIdx}-${c.key}`}
                      field={{ ...c, position: cellPos }}
                      value={values.tables[t.key]?.[rowIdx]?.[c.key]}
                      onChange={(v) => setTableCell(t.key, rowIdx, c.key, v)}
                      imgWidth={SCREEN_W}
                      imgHeight={imgHeight}
                      colors={colors}
                    />
                  );
                }),
              ),
            )}
          </View>
        </ScrollView>

        {/* Fallback: anything Gemini extracted without a position lives
            here so the electrician can still fill it. Tables without
            rowPositions render here as a flat list too. */}
        {(unpositionedFields.length > 0 ||
          tables.some((t) => !t.rowPositions?.length)) && (
          <View style={styles.fallbackBlock}>
            <Text style={styles.fallbackHint}>
              These regions didn't get a precise location from the AI — fill them here.
            </Text>

            {unpositionedFields.map((f) => (
              <ListInput
                key={f.key}
                field={f}
                value={values.fields[f.key]}
                onChange={(v) => setFieldValue(f.key, v)}
                colors={colors}
                styles={styles}
              />
            ))}

            {tables
              .filter((t) => !t.rowPositions?.length)
              .map((t) => {
                const rows = values.tables[t.key] ?? [];
                return (
                  <View key={t.key} style={{ marginTop: spacing.md }}>
                    <Text style={styles.fallbackTableLabel}>{t.label}</Text>
                    {rows.map((row, rowIdx) => (
                      <View key={rowIdx} style={styles.fallbackRowCard}>
                        <Text style={styles.fallbackRowLabel}>Row {rowIdx + 1}</Text>
                        {t.columns.map((c) => (
                          <ListInput
                            key={c.key}
                            field={c}
                            value={row[c.key]}
                            onChange={(v) => setTableCell(t.key, rowIdx, c.key, v)}
                            colors={colors}
                            styles={styles}
                          />
                        ))}
                      </View>
                    ))}
                    <TouchableOpacity
                      style={styles.addRowBtn}
                      onPress={() =>
                        setValues((prev) => ({
                          ...prev,
                          tables: {
                            ...prev.tables,
                            [t.key]: [...(prev.tables[t.key] ?? []), {}],
                          },
                        }))
                      }
                      accessibilityRole="button"
                    >
                      <Ionicons name="add-circle-outline" size={18} color={colors.payment} />
                      <Text style={styles.addRowText}>Add row</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
          </View>
        )}

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>

      {/* SPT-336 — floating voice-fill action button. Sits above the
          bottom Export bar so it's reachable without scrolling. */}
      <TouchableOpacity
        style={styles.voiceFab}
        onPress={() => setVoiceOpen(true)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Voice fill"
      >
        <Ionicons name="mic" size={22} color="#fff" />
      </TouchableOpacity>

      <View style={styles.bottomBar}>
        <Button
          title={exporting ? 'Exporting…' : 'Export PDF'}
          onPress={handleExport}
          disabled={exporting}
          variant="payment"
          fullWidth
        />
      </View>

      {/* SPT-336 — KeyboardAvoidingView removed (was crashing iOS
          bridge with "Malformed calls from JS"). iOS Modal already
          adjusts its sheet position when the keyboard opens via the
          `presentationStyle` default; manual KAV inside a Modal
          double-pushes and corrupts the layout commands. */}
      <Modal
        visible={voiceOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setVoiceOpen(false)}
      >
        <View style={styles.voiceModalRoot}>
          <Pressable style={styles.voiceBackdrop} onPress={() => setVoiceOpen(false)} />
          <View style={styles.voiceSheet}>
            <View style={styles.voiceHeader}>
              <Text style={styles.voiceTitle}>Voice fill</Text>
              <TouchableOpacity onPress={() => setVoiceOpen(false)} accessibilityRole="button">
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.voiceHint}>
              Tap the mic on your keyboard, then speak everything you'd write on the cert. AI
              routes the words to the right fields.
            </Text>
            <Text style={styles.voiceHint}>
              Example: "Installation address 12 Main Road, date of inspection 23rd May, polarity
              confirmed, Ze 0.35 ohms."
            </Text>
            <TextInput
              style={styles.voiceInput}
              value={voiceTranscript}
              onChangeText={setVoiceTranscript}
              placeholder="Dictate or type here…"
              placeholderTextColor={colors.text.tertiary}
              multiline
              autoFocus
            />
            <Button
              title={voiceParsing ? 'Filling…' : 'Apply'}
              onPress={handleApplyVoice}
              disabled={voiceParsing || !voiceTranscript.trim()}
              variant="payment"
              fullWidth
            />
            {voiceParsing && (
              <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
                <ActivityIndicator color={colors.payment} />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function OverlayInput({
  field,
  value,
  onChange,
  imgWidth,
  imgHeight,
  colors,
}: {
  field: CertField;
  value: CertScalarValue | undefined;
  onChange: (v: CertScalarValue) => void;
  imgWidth: number;
  imgHeight: number;
  colors: ReturnType<typeof useColors>;
}) {
  const pos = field.position!;
  const left = Math.max(0, pos.x * imgWidth);
  const top = Math.max(0, pos.y * imgHeight);
  const width = Math.max(20, pos.w * imgWidth);
  const height = Math.max(18, pos.h * imgHeight);

  const [focused, setFocused] = React.useState(false);

  if (field.type === 'checkbox') {
    const checked = value === true;
    return (
      <TouchableOpacity
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        style={[
          overlayStyles.box,
          {
            left,
            top,
            width,
            height,
            backgroundColor: checked ? colors.payment : 'transparent',
            borderColor: checked ? colors.payment : 'rgba(0,122,255,0.30)',
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        {checked && <Ionicons name="checkmark" size={Math.min(14, height * 0.7)} color="#fff" />}
      </TouchableOpacity>
    );
  }

  // Visual recipe: the box almost disappears when empty (dashed,
  // 25% opacity outline, no fill) so the original cert reads
  // cleanly. On focus the border solidifies + the fill nudges
  // up so the user knows they're typing in the right slot. The
  // typed value renders in ink-dark so it reads as if hand-written
  // on the cert, not as form-app blue.
  return (
    <TextInput
      style={[
        overlayStyles.box,
        {
          left,
          top,
          width,
          height,
          color: '#0D0D0D',
          backgroundColor: focused ? 'rgba(0,122,255,0.08)' : 'transparent',
          borderColor: focused ? colors.payment : 'rgba(0,122,255,0.28)',
          borderStyle: focused ? 'solid' : 'dashed',
          fontSize: Math.max(9, Math.min(13, height * 0.55)),
          paddingHorizontal: 3,
        },
      ]}
      value={value === null || value === undefined ? '' : String(value)}
      onChangeText={(s) => onChange(coerce(field.type, s))}
      placeholder=""
      keyboardType={keyboardFor(field.type)}
      autoCapitalize="none"
      autoCorrect={false}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}

function ListInput({
  field,
  value,
  onChange,
  colors,
  styles,
}: {
  field: CertField;
  value: CertScalarValue | undefined;
  onChange: (v: CertScalarValue) => void;
  colors: ReturnType<typeof useColors>;
  styles: ReturnType<typeof makeStyles>;
}) {
  if (field.type === 'checkbox') {
    const checked = value === true;
    return (
      <TouchableOpacity
        style={styles.listCheckboxRow}
        onPress={() => onChange(!checked)}
        activeOpacity={0.7}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
      >
        <Ionicons
          name={checked ? 'checkbox' : 'square-outline'}
          size={22}
          color={checked ? colors.payment : colors.text.tertiary}
        />
        <Text style={styles.listCheckboxLabel}>{field.label}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={styles.listInputRow}>
      <Text style={styles.listInputLabel}>{field.label}</Text>
      <TextInput
        style={styles.listInput}
        value={value === null || value === undefined ? '' : String(value)}
        onChangeText={(s) => onChange(coerce(field.type, s))}
        placeholder={field.hint ?? ''}
        placeholderTextColor={colors.text.tertiary}
        keyboardType={keyboardFor(field.type)}
      />
    </View>
  );
}

function isValidPos(p?: CertPosition | null): boolean {
  if (!p) return false;
  return (
    typeof p.x === 'number' &&
    typeof p.y === 'number' &&
    typeof p.w === 'number' &&
    typeof p.h === 'number' &&
    p.w > 0 &&
    p.h > 0 &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x + p.w <= 1.05 &&
    p.y + p.h <= 1.05
  );
}

function sliceRow(rowPos: CertPosition, colIdx: number, colCount: number): CertPosition {
  const colW = rowPos.w / colCount;
  return {
    x: rowPos.x + colW * colIdx,
    y: rowPos.y,
    w: colW,
    h: rowPos.h,
  };
}

function coerce(type: CertFieldType, raw: string): CertScalarValue {
  if (raw === '') return '';
  if (type === 'number') {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : raw;
  }
  return raw;
}

function keyboardFor(type: CertFieldType): any {
  switch (type) {
    case 'number':
      return 'decimal-pad';
    case 'date':
      return 'numbers-and-punctuation';
    default:
      return 'default';
  }
}

const overlayStyles = StyleSheet.create({
  box: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: 3,
  },
});

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    scroll: {
      paddingBottom: spacing.lg,
    },
    canvas: {
      backgroundColor: colors.bg.input,
      position: 'relative',
    },
    fallbackBlock: {
      padding: layout.screenPadding,
      gap: spacing.sm,
    },
    fallbackHint: {
      ...typography.caption,
      color: colors.text.secondary,
      marginBottom: spacing.sm,
    },
    listInputRow: {
      marginBottom: spacing.sm,
    },
    listInputLabel: {
      ...typography.caption,
      color: colors.text.secondary,
      marginBottom: 4,
    },
    listInput: {
      ...typography.body,
      color: colors.text.primary,
      backgroundColor: colors.bg.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    listCheckboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    listCheckboxLabel: {
      ...typography.body,
      color: colors.text.primary,
      flex: 1,
    },
    fallbackTableLabel: {
      ...typography.label,
      color: colors.text.primary,
      marginBottom: spacing.sm,
    },
    fallbackRowCard: {
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.bg.card,
      marginBottom: spacing.sm,
    },
    fallbackRowLabel: {
      ...typography.captionBold,
      color: colors.text.secondary,
      marginBottom: spacing.sm,
    },
    addRowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border.light,
    },
    addRowText: {
      ...typography.label,
      color: colors.payment,
    },
    bottomBar: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      backgroundColor: colors.bg.screen,
    },
    voiceFab: {
      position: 'absolute',
      right: spacing.lg,
      bottom: 84,
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.payment,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.lg,
    },
    voiceModalRoot: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    voiceBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.35)',
    },
    voiceSheet: {
      backgroundColor: colors.bg.screen,
      padding: layout.screenPadding,
      paddingBottom: spacing.xxl,
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
      gap: spacing.sm,
    },
    voiceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    voiceTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    voiceHint: {
      ...typography.caption,
      color: colors.text.secondary,
    },
    voiceInput: {
      ...typography.body,
      color: colors.text.primary,
      backgroundColor: colors.bg.card,
      borderRadius: radii.md,
      padding: spacing.md,
      minHeight: 120,
      textAlignVertical: 'top',
      marginVertical: spacing.sm,
      ...shadows.sm,
    },
  });
