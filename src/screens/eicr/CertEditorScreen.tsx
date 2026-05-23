/**
 * SPT-323 — CertEditorScreen (unified editor).
 *
 * Merges the old TemplateBuilder + FillCertScreen into one surface. The
 * old split (place fields in screen 1, fill them in screen 2) was
 * artificial friction. Now: tap empty area -> a box appears with the
 * keyboard already focused, the electrician types, drags to nudge,
 * autosaves. One screen, one mental model.
 *
 * Data model: each cert is a single `cert_templates` row that holds
 * both the field layout (`fields`) and the typed values (`values`,
 * added in migration 038). No more cert_template_fills round-trip.
 *
 * Long-press a box opens an action sheet (change type, delete).
 * Drag handle at top-left of the box is visible only when focused so
 * the canvas stays readable when not editing.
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
  Animated,
  PanResponder,
  Pressable,
  ActionSheetIOS,
  Platform,
  Keyboard,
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
import { exportFilledCertPdf, exportFillableCertPdf } from '../../lib/cert-template-pdf';
import {
  CertField,
  CertFieldType,
  CertFillValues,
  CertPosition,
  CertScalarValue,
} from '../../types/cert-template';

type RouteParams = {
  templateId: string;
  templateName: string;
  // Single source — back-compat for legacy callers.
  sourceUri?: string;
  // SPT-338 — multi-page sources, one entry per page.
  sourceUris?: string[];
  // When opening an existing cert from "My Templates":
  existingFields?: CertField[];
  existingValues?: CertFillValues;
};

const SCREEN_W = Dimensions.get('window').width;

const DEFAULT_SIZE: Record<CertFieldType, { w: number; h: number }> = {
  text: { w: 0.32, h: 0.028 },
  number: { w: 0.12, h: 0.028 },
  date: { w: 0.18, h: 0.028 },
  checkbox: { w: 0.03, h: 0.03 },
  signature: { w: 0.35, h: 0.06 },
};

export default function CertEditorScreen({ route, navigation }: { route: any; navigation: any }) {
  const { templateId, templateName, sourceUri, sourceUris, existingFields, existingValues } =
    route.params as RouteParams;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  // SPT-338 — pages array; falls back to a single page if only
  // sourceUri was passed (legacy callers / library pick / single
  // scanner page).
  const pages = useMemo<string[]>(() => {
    if (sourceUris && sourceUris.length > 0) return sourceUris;
    if (sourceUri) return [sourceUri];
    return [];
  }, [sourceUri, sourceUris]);
  const [pageIdx, setPageIdx] = useState(0);
  const currentPageUri = pages[pageIdx] ?? pages[0];

  // Per-page aspect ratio so each page renders at its correct size.
  const [imgAspect, setImgAspect] = useState<number>(1.414);
  const [canvasWidth, setCanvasWidth] = useState<number>(SCREEN_W);
  const [fields, setFields] = useState<CertField[]>(existingFields ?? []);
  const [values, setValues] = useState<Record<string, CertScalarValue>>(
    (existingValues?.fields as any) ?? {},
  );
  const [focusedFieldKey, setFocusedFieldKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const valuesRef = useRef(values);
  const fieldsRef = useRef(fields);
  valuesRef.current = values;
  fieldsRef.current = fields;

  useEffect(() => {
    if (!currentPageUri) return;
    Image.getSize(
      currentPageUri,
      (w, h) => {
        if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
        const a = h / w;
        setImgAspect(a < 1 ? 1 / a : a);
      },
      () => {},
    );
  }, [currentPageUri]);

  const imgHeight = canvasWidth * imgAspect;

  // Fields visible on the current page (pageIndex undefined = page 0).
  const fieldsOnPage = useMemo(
    () => fields.filter((f) => (f.pageIndex ?? 0) === pageIdx),
    [fields, pageIdx],
  );

  // Debounced autosave to cert_templates (values + fields).
  useEffect(() => {
    if (!user?.id || !templateId) return;
    const t = setTimeout(() => {
      supabase
        .from('cert_templates')
        .update({
          fields: { fields: fieldsRef.current, tables: [] },
          values: { fields: valuesRef.current, tables: {} },
          updated_at: new Date().toISOString(),
        })
        .eq('id', templateId)
        .then(({ error }) => {
          if (error) console.warn('[CertEditor] autosave failed:', error.message);
        });
    }, 600);
    return () => clearTimeout(t);
  }, [fields, values, templateId, user?.id]);

  const handleCanvasTap = (locX: number, locY: number) => {
    const nx = locX / canvasWidth;
    const ny = locY / imgHeight;
    const size = DEFAULT_SIZE.text;
    const newKey = `f_${Date.now()}`;
    const newField: CertField = {
      key: newKey,
      label: '',
      type: 'text',
      pageIndex: pageIdx,
      position: {
        x: Math.max(0, Math.min(1 - size.w, nx - size.w / 2)),
        y: Math.max(0, Math.min(1 - size.h, ny - size.h / 2)),
        w: size.w,
        h: size.h,
      },
    };
    setFields((prev) => [...prev, newField]);
    setFocusedFieldKey(newKey);
  };

  const updateFieldValue = (key: string, value: CertScalarValue) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const updateFieldPosition = (key: string, position: CertPosition) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, position } : f)));
  };

  const changeFieldType = (key: string, type: CertFieldType) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        const def = DEFAULT_SIZE[type];
        return {
          ...f,
          type,
          position: f.position ? { x: f.position.x, y: f.position.y, w: def.w, h: def.h } : undefined,
        };
      }),
    );
  };

  const deleteField = (key: string) => {
    setFields((prev) => prev.filter((f) => f.key !== key));
    setValues((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (focusedFieldKey === key) setFocusedFieldKey(null);
  };

  const openActionMenu = (key: string) => {
    if (Platform.OS !== 'ios') {
      Alert.alert('Field options', '', [
        { text: 'Change type to text', onPress: () => changeFieldType(key, 'text') },
        { text: 'Change type to number', onPress: () => changeFieldType(key, 'number') },
        { text: 'Change type to date', onPress: () => changeFieldType(key, 'date') },
        { text: 'Change type to checkbox', onPress: () => changeFieldType(key, 'checkbox') },
        { text: 'Delete', style: 'destructive', onPress: () => deleteField(key) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Field options',
        options: ['Cancel', 'Text', 'Number', 'Date', 'Checkbox', 'Signature', 'Delete'],
        cancelButtonIndex: 0,
        destructiveButtonIndex: 6,
      },
      (idx) => {
        const typeMap: Record<number, CertFieldType> = {
          1: 'text', 2: 'number', 3: 'date', 4: 'checkbox', 5: 'signature',
        };
        if (typeMap[idx]) changeFieldType(key, typeMap[idx]);
        else if (idx === 6) deleteField(key);
      },
    );
  };

  const runExport = async (mode: 'flat' | 'fillable') => {
    Keyboard.dismiss();
    setExporting(true);
    try {
      const exporter = mode === 'fillable' ? exportFillableCertPdf : exportFilledCertPdf;
      await exporter({
        templateName,
        // SPT-338 — pass all pages so the PDF exporter emits a real
        // N-page document (each scanned page becomes its own PDF page
        // with its own field overlays).
        sourceUris: pages,
        fields,
        tables: [],
        values: { fields: values, tables: {} },
      });
    } catch (err: any) {
      Alert.alert('Export failed', err?.message ?? 'Unknown error');
    } finally {
      setExporting(false);
    }
  };

  const handleExport = () => {
    if (fields.length === 0 || exporting) return;
    // SPT-324 — give the user a choice: flatten the values onto the
    // image (default; what most customers expect to receive), or emit
    // a fillable PDF where every field is a real AcroForm widget the
    // customer can still edit in Acrobat / Files / iOS Markup.
    Alert.alert(
      'Export PDF',
      'Choose how to export this cert.',
      [
        {
          text: 'Flat PDF (recommended)',
          onPress: () => runExport('flat'),
        },
        {
          text: 'Fillable PDF',
          onPress: () => runExport('fillable'),
        },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true },
    );
  };

  const handleDone = async () => {
    Keyboard.dismiss();
    // Mark completed on Done press (autosave already wrote the latest data).
    if (user?.id && templateId) {
      await supabase
        .from('cert_templates')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', templateId);
    }
    navigation.goBack();
  };

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader
        title={templateName}
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity onPress={handleDone} accessibilityRole="button">
            <Text style={styles.doneBtn}>Done</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* SPT-323 phase B — canvas is a single fixed-aspect box with
            overflow: hidden. Pinch-zoom was sitting in another
            ScrollView that turned out to be the cause of the
            right-side cropping (its contentSize grew when child
            absolute positions overflowed). Static canvas now; zoom is
            queued as a follow-up using react-native-zoom-view or
            similar that doesn't widen its contentSize on overflow. */}
        <View
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Number.isFinite(w) && w > 0) setCanvasWidth(w);
          }}
          style={{ width: '100%', overflow: 'hidden' }}
        >
          <Pressable
            style={[
              styles.canvas,
              {
                width: '100%',
                aspectRatio: 1 / imgAspect,
                overflow: 'hidden',
              },
            ]}
            onPress={(e) => {
              handleCanvasTap(e.nativeEvent.locationX, e.nativeEvent.locationY);
            }}
          >
            <Image
              source={{ uri: currentPageUri }}
              style={StyleSheet.absoluteFillObject}
              resizeMode="contain"
            />
            {fieldsOnPage.map((f) => (
              <EditableBox
                key={f.key}
                field={f}
                value={values[f.key]}
                imgWidth={canvasWidth}
                imgHeight={imgHeight}
                focused={focusedFieldKey === f.key}
                onFocus={() => setFocusedFieldKey(f.key)}
                onBlur={() => setFocusedFieldKey((cur) => (cur === f.key ? null : cur))}
                onChangeValue={(v) => updateFieldValue(f.key, v)}
                onChangePosition={(p) => updateFieldPosition(f.key, p)}
                onLongPress={() => openActionMenu(f.key)}
                colors={colors}
              />
            ))}
          </Pressable>
        </View>

        {pages.length > 1 && (
          <View style={styles.pager}>
            <TouchableOpacity
              onPress={() => setPageIdx((i) => Math.max(0, i - 1))}
              disabled={pageIdx === 0}
              style={[styles.pagerBtn, pageIdx === 0 && styles.pagerBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Previous page"
            >
              <Ionicons name="chevron-back" size={18} color={pageIdx === 0 ? colors.text.tertiary : colors.payment} />
            </TouchableOpacity>
            <Text style={styles.pagerLabel}>
              Page {pageIdx + 1} of {pages.length}
            </Text>
            <TouchableOpacity
              onPress={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
              disabled={pageIdx >= pages.length - 1}
              style={[styles.pagerBtn, pageIdx >= pages.length - 1 && styles.pagerBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Next page"
            >
              <Ionicons
                name="chevron-forward"
                size={18}
                color={pageIdx >= pages.length - 1 ? colors.text.tertiary : colors.payment}
              />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.belowCanvas}>
          <Text style={styles.helpLine}>
            Tap the cert to drop a field. Long-press a field for options.
            {pages.length > 1 ? ' Swipe between pages with the arrows.' : ''}
          </Text>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Button
          title={exporting ? 'Exporting…' : 'Export PDF'}
          onPress={handleExport}
          disabled={exporting || fields.length === 0}
          variant="payment"
          fullWidth
        />
      </View>
    </ScreenContainer>
  );
}

function EditableBox({
  field,
  value,
  imgWidth,
  imgHeight,
  focused,
  onFocus,
  onBlur,
  onChangeValue,
  onChangePosition,
  onLongPress,
  colors,
}: {
  field: CertField;
  value: CertScalarValue | undefined;
  imgWidth: number;
  imgHeight: number;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onChangeValue: (v: CertScalarValue) => void;
  onChangePosition: (p: CertPosition) => void;
  onLongPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  const pos = field.position!;
  const left = pos.x * imgWidth;
  const top = pos.y * imgHeight;
  const width = Math.max(28, pos.w * imgWidth);
  const height = Math.max(22, pos.h * imgHeight);
  const inputRef = useRef<TextInput>(null);

  // Drag handle PanResponder. Only the drag-dot grabs the gesture so
  // taps elsewhere fall through to TextInput focus.
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const responder = useRef(
    PanResponder.create({
      // SPT-323 — only capture actual drags. Single taps fall through
      // to the Pressable's onPress so the drag dot doubles as the
      // "field options" trigger (tap = menu, drag = move).
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5 || Math.abs(g.dy) > 5,
      onPanResponderGrant: () => {
        pan.setOffset({ x: (pan.x as any)._value, y: (pan.y as any)._value });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        pan.flattenOffset();
        const dx = g.dx / imgWidth;
        const dy = g.dy / imgHeight;
        onChangePosition({
          x: Math.max(0, Math.min(1 - pos.w, pos.x + dx)),
          y: Math.max(0, Math.min(1 - pos.h, pos.y + dy)),
          w: pos.w,
          h: pos.h,
        });
        pan.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  // Auto-focus newly-created boxes (the parent set focusedFieldKey to
  // this key) — opens the keyboard immediately so the user types.
  useEffect(() => {
    if (focused) {
      const id = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(id);
    }
  }, [focused]);

  if (field.type === 'checkbox') {
    const checked = value === true;
    return (
      <Animated.View
        style={[
          overlayStyles.boxWrap,
          { left, top, width, height, transform: pan.getTranslateTransform() },
        ]}
      >
        <Pressable
          onPress={() => onChangeValue(!checked)}
          onLongPress={onLongPress}
          style={[
            overlayStyles.checkbox,
            {
              borderColor: focused ? colors.payment : 'rgba(0,122,255,0.3)',
              backgroundColor: checked ? colors.payment : 'transparent',
            },
          ]}
        >
          {checked && <Ionicons name="checkmark" size={Math.min(14, height * 0.65)} color="#fff" />}
        </Pressable>
        {focused && (
          <View {...responder.panHandlers} style={overlayStyles.dragHandle}>
            <Ionicons name="move-outline" size={10} color={colors.payment} />
          </View>
        )}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        overlayStyles.boxWrap,
        { left, top, width, height, transform: pan.getTranslateTransform() },
      ]}
    >
      <TextInput
        ref={inputRef}
        style={[
          overlayStyles.input,
          {
            borderColor: focused ? colors.payment : 'rgba(0,0,0,0.18)',
            borderStyle: focused ? 'solid' : 'dashed',
            backgroundColor: focused ? 'rgba(0,122,255,0.06)' : 'transparent',
            fontSize: Math.max(9, Math.min(13, height * 0.55)),
          },
        ]}
        value={value === null || value === undefined ? '' : String(value)}
        onChangeText={(s) => onChangeValue(coerce(field.type, s))}
        keyboardType={keyboardFor(field.type)}
        autoCapitalize="none"
        autoCorrect={false}
        onFocus={onFocus}
        onBlur={onBlur}
        selectionColor={colors.payment}
      />
      {focused && (
        // Drag handle: tap = action menu (delete / change type),
        // drag = move the box. PanResponder only captures actual
        // movement (>5px) so single taps fall through to onPress.
        <Pressable
          onPress={onLongPress}
          {...responder.panHandlers}
          style={overlayStyles.dragHandle}
          accessibilityRole="button"
          accessibilityLabel="Field options"
        >
          <Ionicons name="ellipsis-horizontal" size={12} color={colors.payment} />
        </Pressable>
      )}
    </Animated.View>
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
    case 'number': return 'decimal-pad';
    case 'date': return 'numbers-and-punctuation';
    default: return 'default';
  }
}

const overlayStyles = StyleSheet.create({
  boxWrap: {
    position: 'absolute',
  },
  input: {
    width: '100%',
    height: '100%',
    borderWidth: 1,
    borderRadius: 3,
    color: '#0D0D0D',
    paddingHorizontal: 3,
    paddingVertical: 0,
  },
  checkbox: {
    width: '100%',
    height: '100%',
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    position: 'absolute',
    top: -14,
    left: -10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,122,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    ...{ shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  },
});

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    scroll: {
      paddingBottom: spacing.lg,
    },
    doneBtn: {
      ...typography.label,
      color: colors.payment,
    },
    canvas: {
      backgroundColor: colors.bg.input,
      position: 'relative',
    },
    belowCanvas: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.md,
    },
    helpLine: {
      ...typography.caption,
      color: colors.text.secondary,
      textAlign: 'center',
    },
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    pagerBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.bg.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pagerBtnDisabled: {
      backgroundColor: colors.bg.input,
    },
    pagerLabel: {
      ...typography.label,
      color: colors.text.primary,
      minWidth: 120,
      textAlign: 'center',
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
