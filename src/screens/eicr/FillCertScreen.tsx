/**
 * SPT-323 — FillCertScreen.
 *
 * Renders an editable form derived from an AI-extracted cert template.
 * The source image sits at the top as visual context; below it, scalar
 * fields render as inputs and tables render as repeatable row groups.
 * Values autosave to cert_template_fills every ~700ms; tapping
 * "Export PDF" generates a flattened printable copy.
 *
 * Voice fill is a planned follow-up (the Gemini prompt is already
 * structured to make a voice-transcript -> values mapping
 * straightforward to add).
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
import {
  CertField,
  CertFieldType,
  CertFillValues,
  CertScalarValue,
  CertTable,
  emptyFillValues,
} from '../../types/cert-template';

type RouteParams = {
  templateId: string;
  templateName: string;
  sourceUri: string; // local file:// URI captured during this session
  fields: CertField[];
  tables: CertTable[];
  existingFillId?: string;
  existingValues?: CertFillValues;
};

export default function FillCertScreen({ route, navigation }: { route: any; navigation: any }) {
  const { templateId, templateName, sourceUri, fields, tables, existingFillId, existingValues } =
    route.params as RouteParams;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [values, setValues] = useState<CertFillValues>(existingValues ?? emptyFillValues());
  const [fillId, setFillId] = useState<string | null>(existingFillId ?? null);
  const [exporting, setExporting] = useState(false);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Create the fill row up-front so every autosave can UPDATE rather than
  // race with INSERT. Mirrors the pattern OfficialQuoteScreen uses for
  // blank-draft jobs (SPT-226).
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
          console.warn('[FillCert] could not create fill row:', error.message);
          return;
        }
        setFillId(id);
      });
  }, [fillId, user?.id, templateId]);

  // Debounced autosave — same recipe as OfficialQuote draft autosave.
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

  const addTableRow = (tableKey: string) => {
    setValues((prev) => ({
      ...prev,
      tables: { ...prev.tables, [tableKey]: [...(prev.tables[tableKey] ?? []), {}] },
    }));
  };

  const removeTableRow = (tableKey: string, rowIdx: number) => {
    setValues((prev) => {
      const rows = [...(prev.tables[tableKey] ?? [])];
      rows.splice(rowIdx, 1);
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

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader title="Fill cert" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Image source={{ uri: sourceUri }} style={styles.preview} resizeMode="contain" />
        <Text style={styles.templateName}>{templateName}</Text>
        <Text style={styles.hintLine}>
          Saved automatically. Tap Export PDF when you're done to share or print.
        </Text>

        {fields.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Details</Text>
            {fields.map((f) => (
              <FieldRow
                key={f.key}
                field={f}
                value={values.fields[f.key]}
                onChange={(v) => setFieldValue(f.key, v)}
                colors={colors}
                styles={styles}
              />
            ))}
          </View>
        )}

        {tables.map((t) => {
          const rows = values.tables[t.key] ?? [];
          return (
            <View key={t.key} style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionLabel}>{t.label}</Text>
                <Text style={styles.sectionMeta}>
                  {rows.length} of {t.maxRows ?? '∞'}
                </Text>
              </View>

              {rows.map((row, rowIdx) => (
                <View key={rowIdx} style={styles.rowCard}>
                  <View style={styles.rowHeader}>
                    <Text style={styles.rowHeaderText}>Row {rowIdx + 1}</Text>
                    <TouchableOpacity
                      onPress={() => removeTableRow(t.key, rowIdx)}
                      accessibilityRole="button"
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.status.error} />
                    </TouchableOpacity>
                  </View>
                  {t.columns.map((c) => (
                    <FieldRow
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

              {(!t.maxRows || rows.length < t.maxRows) && (
                <TouchableOpacity style={styles.addRowBtn} onPress={() => addTableRow(t.key)} accessibilityRole="button">
                  <Ionicons name="add-circle-outline" size={18} color={colors.payment} />
                  <Text style={styles.addRowText}>Add row</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>

      <View style={styles.bottomBar}>
        <Button
          title={exporting ? 'Exporting…' : 'Export PDF'}
          onPress={handleExport}
          disabled={exporting}
          variant="payment"
          fullWidth
        />
      </View>
    </ScreenContainer>
  );
}

function FieldRow({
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
        style={styles.checkboxRow}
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
        <Text style={styles.checkboxLabel}>{field.label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.inputRow}>
      <Text style={styles.inputLabel}>
        {field.label}
        {field.hint ? <Text style={styles.inputHint}>  ({field.hint})</Text> : null}
      </Text>
      <TextInput
        style={styles.input}
        value={value === null || value === undefined ? '' : String(value)}
        onChangeText={(s) => onChange(coerce(field.type, s))}
        placeholder={field.hint ?? placeholderFor(field.type)}
        placeholderTextColor={colors.text.tertiary}
        keyboardType={keyboardFor(field.type)}
        autoCapitalize={field.type === 'text' ? 'sentences' : 'none'}
        autoCorrect={field.type === 'text'}
      />
    </View>
  );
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

function placeholderFor(type: CertFieldType): string {
  switch (type) {
    case 'date':
      return 'DD/MM/YYYY';
    case 'number':
      return '0';
    case 'signature':
      return '(signature — coming soon)';
    default:
      return '';
  }
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    scroll: {
      padding: layout.screenPadding,
    },
    preview: {
      width: '100%',
      height: 200,
      borderRadius: radii.md,
      backgroundColor: colors.bg.input,
      marginBottom: spacing.md,
    },
    templateName: {
      ...typography.h3,
      color: colors.text.primary,
    },
    hintLine: {
      ...typography.caption,
      color: colors.text.secondary,
      marginTop: 4,
      marginBottom: spacing.lg,
    },
    section: {
      marginBottom: spacing.xl,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    sectionLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    sectionMeta: {
      ...typography.caption,
      color: colors.text.tertiary,
    },
    inputRow: {
      marginBottom: spacing.md,
    },
    inputLabel: {
      ...typography.caption,
      color: colors.text.secondary,
      marginBottom: 4,
    },
    inputHint: {
      color: colors.text.tertiary,
    },
    input: {
      ...typography.body,
      color: colors.text.primary,
      backgroundColor: colors.bg.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      ...shadows.sm,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    checkboxLabel: {
      ...typography.body,
      color: colors.text.primary,
      flex: 1,
    },
    rowCard: {
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.bg.card,
      marginBottom: spacing.sm,
      ...shadows.sm,
    },
    rowHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    rowHeaderText: {
      ...typography.captionBold,
      color: colors.text.secondary,
    },
    addRowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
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
  });
