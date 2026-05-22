/**
 * SPT-323 — TemplateBuilderScreen.
 *
 * Manual cert-template builder. The electrician taps spots on their
 * uploaded cert image to drop input boxes, drags each to position,
 * taps to label + pick type. Set up once per cert type, fill many
 * times. Way more reliable than AI positional output and gives the
 * user exact control.
 *
 * On Save, the boxes are written to cert_templates.fields and we
 * navigate to FillCertScreen for the first fill.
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
  Modal,
  Pressable,
  Dimensions,
  PanResponder,
  Animated,
  Alert,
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
import {
  CertField,
  CertFieldType,
  CertPosition,
} from '../../types/cert-template';

type RouteParams = {
  templateId: string;
  templateName: string;
  sourceUri: string;
};

const SCREEN_W = Dimensions.get('window').width;

// Default dimensions per field type (normalised 0..1). Chosen so a fresh
// drop looks reasonable for the most common cert input regions; user
// can always nudge by dragging or pick a different type to resize.
const DEFAULT_SIZE: Record<CertFieldType, { w: number; h: number }> = {
  text: { w: 0.30, h: 0.025 },
  number: { w: 0.12, h: 0.025 },
  date: { w: 0.18, h: 0.025 },
  checkbox: { w: 0.025, h: 0.025 },
  signature: { w: 0.35, h: 0.06 },
};

export default function TemplateBuilderScreen({ route, navigation }: { route: any; navigation: any }) {
  const { templateId, templateName, sourceUri } = route.params as RouteParams;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  const [imgAspect, setImgAspect] = useState<number>(1 / 1.414);
  const [fields, setFields] = useState<CertField[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Image.getSize(
      sourceUri,
      (w, h) => {
        // iOS sometimes returns pre-rotation dimensions for camera
        // photos with EXIF orientation. Detect landscape-reported
        // images and flip the aspect to portrait if needed — most
        // certs are taller than wide, so default to that orientation.
        const reported = h / w;
        setImgAspect(reported < 1 ? 1 / reported : reported);
      },
      () => {},
    );
  }, [sourceUri]);

  const imgHeight = SCREEN_W * imgAspect;

  const handleCanvasTap = (locX: number, locY: number) => {
    const nx = locX / SCREEN_W;
    const ny = locY / imgHeight;
    const size = DEFAULT_SIZE.text;
    const newField: CertField = {
      key: `field_${Date.now()}`,
      label: '',
      type: 'text',
      position: {
        x: Math.max(0, nx - size.w / 2),
        y: Math.max(0, ny - size.h / 2),
        w: size.w,
        h: size.h,
      },
    };
    setFields((prev) => [...prev, newField]);
    setEditingIdx(fields.length);
  };

  const updateField = (idx: number, patch: Partial<CertField>) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const updatePosition = (idx: number, position: CertPosition) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, position } : f)));
  };

  const deleteField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
    setEditingIdx(null);
  };

  const handleSave = async () => {
    if (!user?.id) return;
    if (fields.some((f) => !f.label.trim())) {
      Alert.alert(
        'Label every field',
        'Tap each box and give it a name before saving (e.g. "Installation address").',
      );
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('cert_templates')
        .update({ fields: { fields, tables: [] } })
        .eq('id', templateId);
      if (error) throw error;
      navigation.replace('FillCert', {
        templateId,
        templateName,
        sourceUri,
        fields,
        tables: [],
      });
    } catch (err: any) {
      Alert.alert('Could not save', err?.message ?? 'Unknown error');
      setSaving(false);
    }
  };

  const editing = editingIdx !== null ? fields[editingIdx] : null;

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <ScreenHeader
        title="Place fields"
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity onPress={handleSave} disabled={saving || fields.length === 0} accessibilityRole="button">
            <Text style={[styles.saveBtn, (saving || fields.length === 0) && styles.saveBtnDisabled]}>
              {saving ? 'Saving…' : 'Save'}
            </Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.hintBar}>
        <Ionicons name="information-circle-outline" size={16} color={colors.text.secondary} />
        <Text style={styles.hintText}>
          Tap an empty spot to drop a field. Drag to position. Tap a box to label / change type / delete.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollView
          style={{ width: SCREEN_W, height: imgHeight }}
          contentContainerStyle={{ width: SCREEN_W, height: imgHeight }}
          maximumZoomScale={4}
          minimumZoomScale={1}
          bouncesZoom
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          pinchGestureEnabled
        >
          <Pressable
            style={[styles.canvas, { width: SCREEN_W, height: imgHeight, overflow: 'hidden' }]}
            onPress={(e) => handleCanvasTap(e.nativeEvent.locationX, e.nativeEvent.locationY)}
          >
            <Image
              source={{ uri: sourceUri }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
            {fields.map((f, idx) => (
              <DraggableField
                key={f.key}
                field={f}
                imgWidth={SCREEN_W}
                imgHeight={imgHeight}
                onTap={() => setEditingIdx(idx)}
                onMove={(p) => updatePosition(idx, p)}
                colors={colors}
              />
            ))}
          </Pressable>
        </ScrollView>

        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {fields.length === 0
              ? 'No fields yet. Tap the cert to drop your first input box.'
              : `${fields.length} field${fields.length === 1 ? '' : 's'} placed.`}
          </Text>
        </View>
      </ScrollView>

      <Modal visible={editingIdx !== null} transparent animationType="slide" onRequestClose={() => setEditingIdx(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setEditingIdx(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit field</Text>
              <TouchableOpacity onPress={() => setEditingIdx(null)} accessibilityRole="button">
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            {editing && editingIdx !== null && (
              <>
                <Text style={styles.modalLabel}>Label</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editing.label}
                  onChangeText={(v) => updateField(editingIdx, { label: v })}
                  placeholder="e.g. Installation address"
                  placeholderTextColor={colors.text.tertiary}
                  autoFocus
                />

                <Text style={[styles.modalLabel, { marginTop: spacing.md }]}>Type</Text>
                <View style={styles.typeRow}>
                  {(['text', 'date', 'number', 'checkbox', 'signature'] as CertFieldType[]).map((t) => {
                    const selected = editing.type === t;
                    return (
                      <TouchableOpacity
                        key={t}
                        style={[styles.typeChip, selected && styles.typeChipSelected]}
                        onPress={() => {
                          // Resize to the new type's default while keeping the
                          // existing top-left position pinned, so retyping a
                          // signature into a checkbox doesn't relocate the box.
                          const def = DEFAULT_SIZE[t];
                          const cur = editing.position;
                          updateField(editingIdx, {
                            type: t,
                            position: cur ? { x: cur.x, y: cur.y, w: def.w, h: def.h } : undefined,
                          });
                        }}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.typeChipText, selected && styles.typeChipTextSelected]}>{t}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => {
                    Alert.alert('Delete this field?', editing.label || 'Untitled field', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteField(editingIdx) },
                    ]);
                  }}
                  accessibilityRole="button"
                >
                  <Ionicons name="trash-outline" size={16} color={colors.status.error} />
                  <Text style={styles.deleteText}>Delete field</Text>
                </TouchableOpacity>

                <Button
                  title="Done"
                  onPress={() => setEditingIdx(null)}
                  variant="payment"
                  fullWidth
                />
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function DraggableField({
  field,
  imgWidth,
  imgHeight,
  onTap,
  onMove,
  colors,
}: {
  field: CertField;
  imgWidth: number;
  imgHeight: number;
  onTap: () => void;
  onMove: (p: CertPosition) => void;
  colors: ReturnType<typeof useColors>;
}) {
  const pos = field.position!;
  const x = pos.x * imgWidth;
  const y = pos.y * imgHeight;
  const w = pos.w * imgWidth;
  const h = pos.h * imgHeight;

  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const tapMeta = useRef({ startTime: 0, moved: false });

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        tapMeta.current = { startTime: Date.now(), moved: false };
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3) tapMeta.current.moved = true;
        Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(_, g);
      },
      onPanResponderRelease: (_, g) => {
        pan.flattenOffset();
        const elapsed = Date.now() - tapMeta.current.startTime;
        if (!tapMeta.current.moved && elapsed < 250) {
          onTap();
          pan.setValue({ x: 0, y: 0 });
          return;
        }
        // Commit the new normalised position.
        const dx = g.dx / imgWidth;
        const dy = g.dy / imgHeight;
        onMove({
          x: Math.max(0, Math.min(1 - pos.w, pos.x + dx)),
          y: Math.max(0, Math.min(1 - pos.h, pos.y + dy)),
          w: pos.w,
          h: pos.h,
        });
        pan.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  const isLabeled = !!field.label.trim();

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        styles.fieldBox,
        {
          left: x,
          top: y,
          width: w,
          height: h,
          transform: pan.getTranslateTransform(),
          borderColor: isLabeled ? colors.payment : colors.status.warning,
          backgroundColor: isLabeled ? 'rgba(0,122,255,0.10)' : 'rgba(255,149,0,0.10)',
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.fieldLabel,
          {
            color: isLabeled ? colors.payment : colors.status.warning,
            fontSize: Math.max(8, Math.min(11, h * 0.55)),
          },
        ]}
      >
        {isLabeled ? field.label : '?'}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fieldBox: {
    position: 'absolute',
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  fieldLabel: {
    fontWeight: '600',
  },
});

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    saveBtn: {
      ...typography.label,
      color: colors.payment,
    },
    saveBtnDisabled: {
      color: colors.text.tertiary,
    },
    hintBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.sm,
      backgroundColor: colors.bg.input,
    },
    hintText: {
      ...typography.caption,
      color: colors.text.secondary,
      flex: 1,
    },
    canvas: {
      backgroundColor: colors.bg.input,
      position: 'relative',
    },
    summary: {
      padding: layout.screenPadding,
    },
    summaryText: {
      ...typography.caption,
      color: colors.text.secondary,
      textAlign: 'center',
    },
    modalRoot: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    modalBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.35)',
    },
    modalSheet: {
      backgroundColor: colors.bg.screen,
      padding: layout.screenPadding,
      paddingBottom: spacing.xxl,
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
      gap: spacing.sm,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    modalLabel: {
      ...typography.caption,
      color: colors.text.secondary,
    },
    modalInput: {
      ...typography.body,
      color: colors.text.primary,
      backgroundColor: colors.bg.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      ...shadows.sm,
    },
    typeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    typeChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      backgroundColor: colors.bg.card,
      borderWidth: 1,
      borderColor: colors.border.light,
    },
    typeChipSelected: {
      backgroundColor: colors.payment,
      borderColor: colors.payment,
    },
    typeChipText: {
      ...typography.captionBold,
      color: colors.text.secondary,
    },
    typeChipTextSelected: {
      color: '#fff',
    },
    deleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
    },
    deleteText: {
      ...typography.label,
      color: colors.status.error,
    },
  });
