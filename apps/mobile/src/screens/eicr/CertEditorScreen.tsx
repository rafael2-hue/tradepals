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
  Image as RNImage,
  Alert,
  Dimensions,
  Animated,
  PanResponder,
  Pressable,
  Keyboard,
} from 'react-native';
// expo-image uses SDWebImage on iOS — sharper decoding + better
// caching than the stock RN Image. RNImage is kept as a fallback
// for the few places we still need Image.getSize.
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, Button, TabFilter } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateUUID } from '../../lib/utils';
import { exportFilledCertPdf, exportFillableCertPdf } from '../../lib/cert-template-pdf';
import { offerSourceSheet, pickPages, decodeBase64 } from '../../lib/cert-page-pick';
// SPT-341 — append-pages flow imports FileSystem to base64 the new
// pages before uploading them to Storage.
import * as FileSystem from 'expo-file-system/legacy';
import {
  CertField,
  CertFieldType,
  CertFillValues,
  CertPosition,
  CertScalarValue,
} from '../../types/cert-template';
// SPT-342 part 2 — CamScanner-style enhancement. The native module
// lives in the dev client; the import is wrapped so the editor still
// loads in Expo Go (where Fast OpenCV isn't linked).
let applyFilter:
  | ((uri: string, preset: string) => Promise<string>)
  | null = null;
try {
  applyFilter = require('../../lib/cert-enhance').applyFilter;
} catch (e) {
  console.log('[CertEditor] cert-enhance not available in this build');
}

type RouteParams = {
  templateId: string;
  templateName: string;
  // Single source — back-compat for legacy callers.
  sourceUri?: string;
  // SPT-338 — multi-page sources, one entry per page.
  sourceUris?: string[];
  // SPT-339 — when ingested from an existing PDF, the original is
  // cached locally so export can use its vector pages as the base.
  originalPdfUri?: string | null;
  // When opening an existing cert from "My Templates":
  existingFields?: CertField[];
  existingValues?: CertFillValues;
  existingPageRotations?: number[];
};

const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;
// SPT-340 — per-page viewing height. Sized so each page fills the
// available viewport between the top chrome (header + mode toggle +
// type picker ≈ 220pt) and the bottom chrome (filter strip + action
// bar + safe-area ≈ 190pt). Pinch zoom happens inside this box.
const PAGE_BOX_HEIGHT = Math.max(360, SCREEN_H - 410);

const DEFAULT_SIZE: Record<CertFieldType, { w: number; h: number }> = {
  text: { w: 0.32, h: 0.028 },
  number: { w: 0.12, h: 0.028 },
  date: { w: 0.18, h: 0.028 },
  checkbox: { w: 0.03, h: 0.03 },
  signature: { w: 0.35, h: 0.06 },
};

export default function CertEditorScreen({ route, navigation }: { route: any; navigation: any }) {
  const {
    templateId,
    templateName,
    sourceUri,
    sourceUris,
    originalPdfUri,
    existingFields,
    existingValues,
    existingPageRotations,
  } = route.params as RouteParams;
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();

  // SPT-338 — pages array; falls back to a single page if only
  // sourceUri was passed (legacy callers / library pick / single
  // scanner page).
  // SPT-340 — pages + rotations live in state so the user can reorder,
  // delete, and rotate them in-place.
  const initialPages = useMemo<string[]>(() => {
    if (sourceUris && sourceUris.length > 0) return sourceUris;
    if (sourceUri) return [sourceUri];
    return [];
  }, [sourceUri, sourceUris]);
  const [pages, setPages] = useState<string[]>(initialPages);
  const [rotations, setRotations] = useState<number[]>(() => {
    if (existingPageRotations && existingPageRotations.length === initialPages.length) {
      return existingPageRotations;
    }
    return initialPages.map(() => 0);
  });

  // Per-page natural aspect ratio (h/w, always ≥ 1 so portraits stay tall).
  // Cached lazily as Image.getSize resolves each page.
  const [pageAspects, setPageAspects] = useState<Record<string, number>>({});
  const [canvasWidth, setCanvasWidth] = useState<number>(SCREEN_W);
  const [fields, setFields] = useState<CertField[]>(existingFields ?? []);
  const [values, setValues] = useState<Record<string, CertScalarValue>>(
    (existingValues?.fields as any) ?? {},
  );
  const [focusedFieldKey, setFocusedFieldKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [name, setName] = useState<string>(templateName);
  // SPT-342 — Edit / Review toggle to mirror the rest of the cert
  // flow (OfficialQuote, NewCertificate). Edit = canvas + field
  // dropping; Review = clean preview of what the PDF will look like.
  const [mode, setMode] = useState<'edit' | 'review'>('edit');
  // SPT-343 — currently-selected field type for the next canvas tap.
  // Replaces the old "drop text then long-press to change type" flow.
  const [selectedType, setSelectedType] = useState<CertFieldType>('text');
  // SPT-340 — chrome stays visible at all zoom levels (matches the
  // CamScanner reference image #16). Pinch + pan happen WITHIN each
  // page's container; the chrome surrounding it doesn't move.
  // Previous chrome-hide logic was removed — it made the rest of the
  // app vanish during zoom which is the opposite of what was wanted.
  const isZoomed = false;
  // SPT-342 — CamScanner-style filter selection. Part 1 was UI-only;
  // part 2 (this) wires the actual OpenCV pipeline. enhancedPages
  // maps page index → file:// URI of the filter-applied JPEG.
  // displayUriFor() falls back to the original URI when no enhanced
  // version exists yet (e.g. mid-application, or when filter='original').
  const [selectedFilter, setSelectedFilter] = useState<string>('original');
  const [enhancedPages, setEnhancedPages] = useState<Record<number, string>>({});
  const [applyingFilter, setApplyingFilter] = useState(false);
  const insets = useSafeAreaInsets();

  // When the filter changes (and we have the native module), apply it
  // to every page in parallel. Cache lives inside cert-enhance, so
  // re-selecting a preset is instant.
  useEffect(() => {
    if (!applyFilter || selectedFilter === 'original') {
      setEnhancedPages({});
      return;
    }
    let cancelled = false;
    setApplyingFilter(true);
    const work = pages.map(async (uri, idx) => {
      try {
        const out = await applyFilter!(uri, selectedFilter);
        if (!cancelled) {
          setEnhancedPages((prev) => ({ ...prev, [idx]: out }));
        }
      } catch (err: any) {
        console.warn(`[CertEditor] filter ${selectedFilter} failed for page ${idx}:`, err?.message);
      }
    });
    Promise.all(work).finally(() => {
      if (!cancelled) setApplyingFilter(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedFilter, pages]);

  const displayUriFor = (idx: number): string => {
    return enhancedPages[idx] ?? pages[idx];
  };

  const valuesRef = useRef(values);
  const fieldsRef = useRef(fields);
  valuesRef.current = values;
  fieldsRef.current = fields;

  // SPT-341 — refs + per-page Y so the below-page pager can scroll
  // smoothly to the previous / next page when its arrows are tapped.
  const scrollRef = useRef<ScrollView>(null);
  const pageOffsets = useRef<number[]>([]);
  // SPT-340 follow-up — refs to each page wrapper so drag-to-place
  // can measure where the page sits on screen and convert release
  // coords into normalized field positions.
  const pageRefs = useRef<Record<number, View | null>>({});
  // Drag state for chip → cert dragging. type comes from the chip
  // that triggered the drag; x/y track the finger position on
  // screen so a floating ghost can follow.
  const [dragChip, setDragChip] = useState<
    { type: CertFieldType; x: number; y: number } | null
  >(null);
  const scrollToPage = (idx: number) => {
    const y = pageOffsets.current[idx];
    if (typeof y === 'number' && scrollRef.current) {
      scrollRef.current.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
    }
  };

  // Per-page natural aspect: captured via the Image's onLoad event so
  // we get exactly what the renderer uses (Image.getSize sometimes
  // drifts from the rendered intrinsic size when EXIF / source quirks
  // are involved). Raw h/w with no orientation flip — rotation is
  // handled separately via the rotations state.
  const captureAspect = (uri: string, w: number, h: number) => {
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    const a = h / w;
    setPageAspects((prev) => (prev[uri] === a ? prev : { ...prev, [uri]: a }));
  };

  const aspectFor = (idx: number): number => {
    const uri = pages[idx];
    const base = (uri && pageAspects[uri]) || 1.414;
    const isQuarterTurn = (rotations[idx] ?? 0) % 180 !== 0;
    return isQuarterTurn ? 1 / base : base;
  };

  const rotationsRef = useRef(rotations);
  rotationsRef.current = rotations;

  // Debounced autosave to cert_templates (values + fields + page state).
  useEffect(() => {
    if (!user?.id || !templateId) return;
    const t = setTimeout(() => {
      supabase
        .from('cert_templates')
        .update({
          fields: {
            fields: fieldsRef.current,
            tables: [],
            // SPT-340 — page rotation state lives next to fields so it
            // travels with the schema on reload.
            pageRotations: rotationsRef.current,
          },
          values: { fields: valuesRef.current, tables: {} },
          updated_at: new Date().toISOString(),
        })
        .eq('id', templateId)
        .then(({ error }) => {
          if (error) console.warn('[CertEditor] autosave failed:', error.message);
        });
    }, 600);
    return () => clearTimeout(t);
  }, [fields, values, rotations, templateId, user?.id]);

  // ── SPT-340 page operations ───────────────────────────────────────
  // Move page i to position j. Updates rotations + every field's
  // pageIndex so anything anchored to the moved pages still lands on
  // the right page after the swap.
  const movePage = (from: number, to: number) => {
    if (from === to) return;
    if (from < 0 || from >= pages.length || to < 0 || to >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setRotations((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setFields((prev) =>
      prev.map((f) => {
        const cur = f.pageIndex ?? 0;
        if (cur === from) return { ...f, pageIndex: to };
        if (from < to && cur > from && cur <= to) return { ...f, pageIndex: cur - 1 };
        if (from > to && cur >= to && cur < from) return { ...f, pageIndex: cur + 1 };
        return f;
      }),
    );
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) {
      Alert.alert('Can’t delete the only page', 'A cert needs at least one page.');
      return;
    }
    Alert.alert('Delete this page?', `Page ${idx + 1} and any fields on it will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete page',
        style: 'destructive',
        onPress: () => {
          setPages((prev) => prev.filter((_, i) => i !== idx));
          setRotations((prev) => prev.filter((_, i) => i !== idx));
          setFields((prev) =>
            prev
              .filter((f) => (f.pageIndex ?? 0) !== idx)
              .map((f) => {
                const cur = f.pageIndex ?? 0;
                return cur > idx ? { ...f, pageIndex: cur - 1 } : f;
              }),
          );
        },
      },
    ]);
  };

  // Rotate the current page 90° clockwise. Field positions on this
  // page are remapped so what was at (x, y, w, h) lands at the same
  // physical spot in the rotated frame: (1 - y - h, x, h, w).
  const rotatePage = (idx: number) => {
    setRotations((prev) => prev.map((r, i) => (i === idx ? (r + 90) % 360 : r)));
    setFields((prev) =>
      prev.map((f) => {
        if ((f.pageIndex ?? 0) !== idx || !f.position) return f;
        const p = f.position;
        return { ...f, position: { x: 1 - p.y - p.h, y: p.x, w: p.h, h: p.w } };
      }),
    );
  };

  const openPageMenu = (idx: number) => {
    const canUp = idx > 0;
    const canDown = idx < pages.length - 1;
    const opts: { text: string; onPress?: () => void; style?: 'destructive' | 'cancel' }[] = [];
    if (canUp) opts.push({ text: 'Move page up', onPress: () => movePage(idx, idx - 1) });
    if (canDown) opts.push({ text: 'Move page down', onPress: () => movePage(idx, idx + 1) });
    opts.push({ text: 'Rotate 90°', onPress: () => rotatePage(idx) });
    opts.push({ text: 'Add more pages', onPress: () => offerSourceSheet(addPagesFromSource) });
    opts.push({ text: 'Delete page', style: 'destructive', onPress: () => deletePage(idx) });
    opts.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(`Page ${idx + 1} of ${pages.length}`, undefined, opts as any);
  };

  // SPT-341 — pick new pages (camera / library / files) and append
  // them to this template. The new pages live in Storage alongside
  // the existing ones; cert_templates.source_paths is rewritten with
  // the combined list. If the user adds a PDF, we drop the original-
  // PDF-as-export-base linkage because mixing vector + raster pages
  // in one export pipeline is non-trivial (see SPT-339 follow-up).
  const [appending, setAppending] = useState(false);
  const addPagesFromSource = async (source: 'camera' | 'library' | 'file') => {
    if (appending || !user?.id) return;
    try {
      const picked = await pickPages(source);
      if (!picked || picked.pageImageUris.length === 0) return;
      setAppending(true);

      // Pull current paths from the DB so we don't have to track them
      // locally — the editor only ever needs the local file URIs.
      const { data: existing } = await supabase
        .from('cert_templates')
        .select('source_paths, original_pdf_path')
        .eq('id', templateId)
        .maybeSingle();
      const existingPaths = (existing?.source_paths ?? []) as string[];
      const baseIdx = pages.length;
      const uploadedPaths: string[] = [];

      for (let i = 0; i < picked.pageImageUris.length; i++) {
        const uri = picked.pageImageUris[i];
        const targetIdx = baseIdx + i;
        const path = `${user.id}/${templateId}/page_${String(targetIdx).padStart(3, '0')}.jpg`;
        const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
        const bytes = decodeBase64(b64);
        const { error } = await supabase.storage
          .from('cert-templates')
          .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(`Upload failed (page ${targetIdx + 1}): ${error.message}`);
        uploadedPaths.push(path);
      }

      // If the user appended a fresh PDF, the previous "use original
      // PDF as export base" optimisation no longer covers every page,
      // so we clear it and let the exporter fall back to the image
      // overlay path uniformly.
      const droppingOriginal = !!originalPdfUri && !!picked.originalPdfLocalUri;
      const merged = [...existingPaths, ...uploadedPaths];
      const { error: updErr } = await supabase
        .from('cert_templates')
        .update({
          source_paths: merged,
          source_path: merged[0],
          original_pdf_path: droppingOriginal ? null : existing?.original_pdf_path,
        })
        .eq('id', templateId);
      if (updErr) throw new Error(updErr.message);

      setPages((prev) => [...prev, ...picked.pageImageUris]);
      setRotations((prev) => [...prev, ...picked.pageImageUris.map(() => 0)]);
    } catch (err: any) {
      console.error('[CertEditor] addPages failed:', err);
      Alert.alert('Could not add pages', err?.message ?? 'Unknown error');
    } finally {
      setAppending(false);
    }
  };

  // SPT-340 follow-up — drop a chip at screen coords (sx, sy). Walks
  // each page's measured rect to find the one under the release point,
  // converts to normalized coords, creates a field of the chip's type.
  const dropChipOnPages = (type: CertFieldType, sx: number, sy: number) => {
    const refs = pageRefs.current;
    const pageIndices = Object.keys(refs).map(Number);
    let pending = pageIndices.length;
    if (pending === 0) {
      setDragChip(null);
      return;
    }
    let dropped = false;
    pageIndices.forEach((idx) => {
      const node = refs[idx];
      if (!node) {
        pending -= 1;
        if (pending === 0 && !dropped) setDragChip(null);
        return;
      }
      node.measureInWindow((px, py, w, h) => {
        if (!dropped && sx >= px && sx <= px + w && sy >= py && sy <= py + h) {
          dropped = true;
          const nx = (sx - px) / w;
          const ny = (sy - py) / h;
          const size = DEFAULT_SIZE[type];
          const newKey = `f_${Date.now()}`;
          setFields((prev) => [
            ...prev,
            {
              key: newKey,
              label: '',
              type,
              pageIndex: idx,
              position: {
                x: Math.max(0, Math.min(1 - size.w, nx - size.w / 2)),
                y: Math.max(0, Math.min(1 - size.h, ny - size.h / 2)),
                w: size.w,
                h: size.h,
              },
            },
          ]);
          if (type === 'text' || type === 'date' || type === 'number') {
            setFocusedFieldKey(newKey);
          }
          setDragChip(null);
        }
        pending -= 1;
        if (pending === 0 && !dropped) setDragChip(null);
      });
    });
  };

  const handleCanvasTap = (pageIdx: number, locX: number, locY: number, pageH: number) => {
    if (mode !== 'edit') return;
    const nx = locX / canvasWidth;
    const ny = locY / pageH;
    const size = DEFAULT_SIZE[selectedType];
    const newKey = `f_${Date.now()}`;
    const newField: CertField = {
      key: newKey,
      label: '',
      type: selectedType,
      pageIndex: pageIdx,
      position: {
        x: Math.max(0, Math.min(1 - size.w, nx - size.w / 2)),
        y: Math.max(0, Math.min(1 - size.h, ny - size.h / 2)),
        w: size.w,
        h: size.h,
      },
    };
    setFields((prev) => [...prev, newField]);
    // Only auto-focus typing fields — checkbox/signature shouldn't
    // hijack the keyboard.
    if (selectedType === 'text' || selectedType === 'date' || selectedType === 'number') {
      setFocusedFieldKey(newKey);
    }
  };

  const updateFieldValue = (key: string, value: CertScalarValue) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const updateFieldPosition = (key: string, position: CertPosition) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, position } : f)));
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

  const runExport = async (mode: 'flat' | 'fillable') => {
    Keyboard.dismiss();
    setExporting(true);
    try {
      const exporter = mode === 'fillable' ? exportFillableCertPdf : exportFilledCertPdf;
      // SPT-342 — export uses the filter-applied images when a filter
      // is active; falls back to originals for 'original' preset or
      // any pages that didn't enhance successfully.
      const exportPages = pages.map((u, i) => enhancedPages[i] ?? u);
      await exporter({
        templateName: name.trim() || templateName,
        // SPT-338 — pass all pages so the PDF exporter emits a real
        // N-page document (each scanned page becomes its own PDF page
        // with its own field overlays).
        sourceUris: exportPages,
        // SPT-339 — when the source is an existing PDF, the exporter
        // copies vector pages from it and overlays widgets, instead
        // of redrawing rasterized images.
        originalPdfUri: originalPdfUri ?? null,
        // SPT-340 — rotation per page; exporter applies via
        // page.setRotation() so the PDF reader respects the user's
        // orientation choice.
        pageRotations: rotations,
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

  // SPT-323 — invoke the Gemini Vision edge function to auto-detect
  // fillable regions in the cert and add them to the canvas. Currently
  // runs on page 1 only; multi-page extract is a follow-up. Returns
  // fields with normalized {x,y,w,h} positions, so we just merge them
  // into the existing fields state (user can delete any they don't want).
  const [extracting, setExtracting] = useState(false);
  const handleAutoDetectFields = async () => {
    if (extracting) return;
    if (!user?.id || !templateId) {
      Alert.alert('Sign in required', 'Sign in to use AI field detection.');
      return;
    }
    setExtracting(true);
    try {
      // The edge fn reads source_path from the cert_templates row. We
      // pass the first page's path (page 1 only for v1).
      const { data: row, error: rowErr } = await supabase
        .from('cert_templates')
        .select('source_path')
        .eq('id', templateId)
        .maybeSingle();
      if (rowErr || !row?.source_path) throw new Error('Template source not found');

      const { data, error } = await supabase.functions.invoke('extract-cert-fields', {
        body: {
          electrician_id: user.id,
          template_id: templateId,
          source_path: row.source_path,
        },
      });
      if (error) throw new Error(error.message ?? 'Auto-detect failed');
      const detected: any[] = Array.isArray((data as any)?.fields) ? (data as any).fields : [];
      if (!detected.length) {
        Alert.alert('No fields detected', 'Try a clearer photo, or drag chips manually.');
        return;
      }

      // Add detected fields to canvas. pageIndex = 0 (page 1).
      // Skip any with a missing position (Gemini sometimes returns a
      // field with a label but no box_2d).
      const additions: CertField[] = detected
        .filter((f) => f?.position && Number.isFinite(f.position.x))
        .map((f, i) => ({
          key: `ai_${Date.now()}_${i}`,
          label: f.label ?? '',
          type: (f.type as CertFieldType) ?? 'text',
          pageIndex: 0,
          position: {
            x: Math.max(0, Math.min(1, f.position.x)),
            y: Math.max(0, Math.min(1, f.position.y)),
            w: Math.max(0.02, Math.min(0.95, f.position.w)),
            h: Math.max(0.015, Math.min(0.15, f.position.h)),
          },
        }));

      setFields((prev) => [...prev, ...additions]);
      Alert.alert(
        'Fields added',
        `${additions.length} field${additions.length === 1 ? '' : 's'} detected. Tap any to edit, or X to remove.`,
      );
    } catch (err: any) {
      console.warn('[CertEditor] auto-detect failed:', err?.message);
      Alert.alert('Auto-detect failed', err?.message ?? 'Unknown error');
    } finally {
      setExtracting(false);
    }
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
      {/* SPT-341 — pushed full-screen header: chevron-back on the
          left (matches the ScreenHeader pattern), inline-rename
          TextInput as the centred title. No sheet drag gesture.
          SPT-340 — hidden when a page is zoomed > 1× so the cert
          image owns the screen. */}
      {!isZoomed && (
      <View style={styles.pageHeader}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={10}
          activeOpacity={0.7}
          style={styles.pageHeaderBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <TextInput
          value={name}
          editable={!isZoomed}
          onChangeText={setName}
          onBlur={() => {
            const trimmed = name.trim();
            if (!trimmed || trimmed === templateName) {
              if (!trimmed) setName(templateName);
              return;
            }
            supabase
              .from('cert_templates')
              .update({ name: trimmed, updated_at: new Date().toISOString() })
              .eq('id', templateId)
              .then(({ error }) => {
                if (error) console.warn('[CertEditor] rename failed:', error.message);
              });
          }}
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
          style={styles.pageHeaderTitle}
          selectionColor={colors.payment}
          accessibilityLabel="Template name"
          textAlign="center"
        />
        <View style={styles.pageHeaderRightSpacer} />
      </View>
      )}

      {/* SPT-342 — Edit / Review segmented control.
          SPT-340 — hidden when zoomed. */}
      {!isZoomed && (
      <View style={styles.modeToggleRow}>
        <TabFilter
          tabs={['Edit', 'Review']}
          activeTab={mode === 'edit' ? 'Edit' : 'Review'}
          onTabChange={(tab) => setMode(tab === 'Review' ? 'review' : 'edit')}
        />
      </View>
      )}

      {/* SPT-343 — field-type picker. Tap an icon, then tap the
          canvas to drop that type. Selected icon highlighted in
          payment blue. Hidden in Review mode + when zoomed. */}
      {mode === 'edit' && !isZoomed && (
        <ScrollView
          horizontal
          style={styles.typePickerScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typePickerRow}
        >
          {(
            [
              { type: 'text', icon: 'text-outline', label: 'Text' },
              { type: 'date', icon: 'calendar-outline', label: 'Date' },
              { type: 'number', icon: 'keypad-outline', label: 'Number' },
              { type: 'checkbox', icon: 'checkbox-outline', label: 'Checkbox' },
              { type: 'signature', icon: 'create-outline', label: 'Signature' },
            ] as { type: CertFieldType; icon: any; label: string }[]
          ).map((t) => {
            const active = selectedType === t.type;
            return (
              <DraggableChip
                key={t.type}
                type={t.type}
                icon={t.icon}
                label={t.label}
                active={active}
                colors={colors}
                styles={styles}
                onSelect={() => setSelectedType(t.type)}
                onDragStart={(x, y) =>
                  setDragChip({ type: t.type, x, y })
                }
                onDragMove={(x, y) =>
                  setDragChip((cur) => (cur ? { ...cur, x, y } : null))
                }
                onDragRelease={(x, y) => dropChipOnPages(t.type, x, y)}
              />
            );
          })}
        </ScrollView>
      )}

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isZoomed}
      >
        {/* All pages stacked vertically. Each page is its own canvas
            with a per-page menu chip (rotate / reorder / delete /
            add). Replaces the old single-canvas + pager. */}
        <View
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Number.isFinite(w) && w > 0) setCanvasWidth(w);
          }}
          style={{ width: '100%' }}
        >
          {pages.map((pageUri, idx) => {
            const pageAspect = aspectFor(idx);
            // Canvas height = canvasWidth × pageAspect, so the
            // container exactly matches the image — no letterboxing.
            const pageH = canvasWidth * pageAspect;
            const rot = rotations[idx] ?? 0;
            const isQuarterTurn = rot % 180 !== 0;
            const fieldsOnPage = fields.filter((f) => (f.pageIndex ?? 0) === idx);
            // Image fills the fixed-size page box; resizeMode contain
            // preserves its natural aspect (letterboxes if needed).
            // For 90/270° rotations, the transform happens around
            // the layout box centre — visual result fits the box.
            const imageStyle = [
              StyleSheet.absoluteFillObject,
              { transform: [{ rotate: `${rot}deg` }] },
            ] as any;
            const isLastPage = idx === pages.length - 1;
            return (
              <View
                key={`${pageUri}-${idx}`}
                ref={(r) => {
                  pageRefs.current[idx] = r;
                }}
                style={styles.pageWrap}
                onLayout={(e) => {
                  pageOffsets.current[idx] = e.nativeEvent.layout.y;
                }}
              >
                {/* SPT-340 (rewritten) — pinch + pan happen WITHIN a
                    fixed, generously-sized container. No chrome
                    hiding, no aspect-matched tiny box. Container
                    height fills the available viewport between the
                    header chrome above and the filter+action bar
                    below; image inside uses contain mode so it
                    touches the sides exactly like CamScanner's
                    editor (ref: image #16). */}
                <ScrollView
                  maximumZoomScale={5}
                  minimumZoomScale={1}
                  pinchGestureEnabled={true}
                  bouncesZoom={true}
                  bounces={false}
                  showsVerticalScrollIndicator={false}
                  showsHorizontalScrollIndicator={false}
                  style={{ width: '100%', aspectRatio: 1 / pageAspect }}
                  contentContainerStyle={{ width: '100%', height: '100%' }}
                >
                <View
                  style={{
                    width: '100%',
                    height: '100%',
                    position: 'relative',
                    backgroundColor: '#ffffff',
                  }}
                >
                  {/* Image layer — fills the fixed-size page box;
                      uses resizeMode contain so the cert's natural
                      aspect is preserved (letterboxes top/bottom or
                      left/right as needed). */}
                  <Image
                    source={{ uri: displayUriFor(idx) }}
                    style={imageStyle}
                    resizeMode="contain"
                    onLoad={(e) => {
                      const src = (e as any).nativeEvent?.source;
                      if (src) captureAspect(pageUri, src.width, src.height);
                    }}
                  />
                  {/* Field overlay + tap target — clipped so fields
                      placed near edges don't escape the page. */}
                  <Pressable
                    style={[StyleSheet.absoluteFillObject, { overflow: 'hidden' }]}
                    onPress={(e) =>
                      handleCanvasTap(idx, e.nativeEvent.locationX, e.nativeEvent.locationY, pageH)
                    }
                  >
                    {mode === 'edit' &&
                      fieldsOnPage.map((f) => (
                        <EditableBox
                          key={f.key}
                          field={f}
                          value={values[f.key]}
                          imgWidth={canvasWidth}
                          imgHeight={pageH}
                          focused={focusedFieldKey === f.key}
                          onFocus={() => setFocusedFieldKey(f.key)}
                          onBlur={() => setFocusedFieldKey((cur) => (cur === f.key ? null : cur))}
                          onChangeValue={(v) => updateFieldValue(f.key, v)}
                          onChangePosition={(p) => updateFieldPosition(f.key, p)}
                          onDelete={() => deleteField(f.key)}
                          colors={colors}
                        />
                      ))}
                    {mode === 'review' &&
                      fieldsOnPage.map((f) => (
                        <ReviewValue
                          key={f.key}
                          field={f}
                          value={values[f.key]}
                          imgWidth={canvasWidth}
                          imgHeight={pageH}
                          colors={colors}
                        />
                      ))}
                  </Pressable>
                </View>
                </ScrollView>
                {mode === 'edit' && !isZoomed && (
                  // Per-page pager bar — hovers below the page.
                  // Left arrow → previous page · centre = "Page X of Y"
                  // (tap opens the rotate/reorder/delete menu) ·
                  // right arrow → next page OR add-page sheet when on
                  // the last page. Hidden when any page is zoomed.
                  <View style={styles.pagerBar}>
                    <TouchableOpacity
                      onPress={() => idx > 0 && scrollToPage(idx - 1)}
                      disabled={idx === 0}
                      activeOpacity={0.7}
                      style={[styles.pagerArrow, idx === 0 && styles.pagerArrowDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel="Previous page"
                      hitSlop={8}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={18}
                        color={idx === 0 ? colors.text.tertiary : colors.payment}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => openPageMenu(idx)}
                      activeOpacity={0.7}
                      style={styles.pagerLabelHit}
                      accessibilityRole="button"
                      accessibilityLabel={`Page ${idx + 1} options`}
                      hitSlop={8}
                    >
                      <Text style={styles.pagerLabel}>
                        Page {idx + 1} of {pages.length}
                      </Text>
                      <Ionicons
                        name="ellipsis-horizontal"
                        size={14}
                        color={colors.text.secondary}
                        style={{ marginLeft: spacing.xs }}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        isLastPage
                          ? offerSourceSheet(addPagesFromSource)
                          : scrollToPage(idx + 1)
                      }
                      activeOpacity={0.7}
                      style={styles.pagerArrow}
                      accessibilityRole="button"
                      accessibilityLabel={isLastPage ? 'Add a new page' : 'Next page'}
                      hitSlop={8}
                    >
                      <Ionicons
                        name={isLastPage ? 'add' : 'chevron-forward'}
                        size={isLastPage ? 22 : 18}
                        color={colors.payment}
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* SPT-342 — CamScanner-style bottom chrome:
          horizontal filter strip + 6-button action bar. Both hide
          when zoomed so the cert image owns the screen. */}
      {!isZoomed && mode === 'edit' && (
        <View style={[styles.camChrome, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}
          >
            {(
              [
                { id: 'original', label: 'Original' },
                { id: 'top1', label: 'Top 1' },
                { id: 'no-shadow', label: 'No Shadow' },
                { id: 'no-handwriting', label: 'No Handwriting' },
                { id: 'lighten', label: 'Lighten' },
                { id: 'enhance', label: 'Enhance' },
                { id: 'eco', label: 'Eco' },
                { id: 'grayscale', label: 'Grayscale' },
              ] as { id: string; label: string }[]
            ).map((f) => {
              const active = selectedFilter === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => setSelectedFilter(f.id)}
                  activeOpacity={0.7}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={f.label}
                  accessibilityState={{ selected: active }}
                >
                  <View
                    style={[
                      styles.filterThumb,
                      active && styles.filterThumbActive,
                    ]}
                  >
                    <Text style={styles.filterThumbGlyph}>Aa</Text>
                  </View>
                  <Text
                    style={[
                      styles.filterLabel,
                      active && styles.filterLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={styles.actionBar}>
            {(
              [
                {
                  id: 'retake',
                  icon: 'camera-outline',
                  label: 'Retake',
                  onPress: () =>
                    Alert.alert('Retake', 'Capture flow rebuild lands with the OpenCV enhancement pipeline.'),
                },
                {
                  id: 'rotate',
                  icon: 'refresh-outline',
                  label: 'Rotate',
                  onPress: () => rotatePage(0),
                },
                {
                  id: 'crop',
                  icon: 'crop-outline',
                  label: 'Crop',
                  onPress: () => {
                    if (pages.length === 0) return;
                    // For now Crop targets page 0; multi-page crop
                    // (which page to crop) is a follow-up.
                    const targetIdx = 0;
                    const sourceUri = pages[targetIdx];
                    navigation.navigate('CertCrop', {
                      sourceUri,
                      onCropped: (newUri: string) => {
                        setPages((prev) => {
                          const next = [...prev];
                          next[targetIdx] = newUri;
                          return next;
                        });
                        // Drop any cached enhanced version for this
                        // page — it was applied to the old URI.
                        setEnhancedPages((prev) => {
                          const next = { ...prev };
                          delete next[targetIdx];
                          return next;
                        });
                      },
                    });
                  },
                },
                {
                  id: 'extract',
                  icon: 'sparkles-outline',
                  label: 'Auto-fields',
                  onPress: handleAutoDetectFields,
                },
                {
                  id: 'sign',
                  icon: 'create-outline',
                  label: 'Sign',
                  onPress: () =>
                    Alert.alert('Sign', 'Tap a Signature field on the cert to draw your signature.'),
                },
                {
                  id: 'done',
                  icon: 'checkmark',
                  label: exporting ? '…' : 'Done',
                  onPress: handleDone,
                  primary: true,
                },
              ] as {
                id: string;
                icon: any;
                label: string;
                onPress: () => void;
                primary?: boolean;
              }[]
            ).map((a) => (
              <TouchableOpacity
                key={a.id}
                onPress={a.onPress}
                disabled={exporting}
                activeOpacity={0.7}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel={a.label}
              >
                <View
                  style={[
                    styles.actionIconWrap,
                    a.primary && styles.actionIconWrapPrimary,
                  ]}
                >
                  <Ionicons
                    name={a.icon}
                    size={a.primary ? 22 : 20}
                    color={a.primary ? '#ffffff' : colors.text.primary}
                  />
                </View>
                <Text
                  style={[
                    styles.actionLabel,
                    a.primary && styles.actionLabelPrimary,
                  ]}
                >
                  {a.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
      {/* SPT-340 follow-up — drag ghost. Floats with the finger
          while a chip is being dragged onto a page. pointerEvents
          'none' so it doesn't swallow gestures from the chip's
          own PanResponder. */}
      {dragChip && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: dragChip.x - 38,
            top: dragChip.y - 22,
            zIndex: 9999,
          }}
        >
          <View
            style={[
              styles.typePickerChip,
              styles.typePickerChipActive,
              { ...shadows.button },
            ]}
          >
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={[styles.typePickerChipLabel, styles.typePickerChipLabelActive]}>
              {dragChip.type[0].toUpperCase() + dragChip.type.slice(1)}
            </Text>
          </View>
        </View>
      )}

      {/* Review mode keeps a single primary CTA (Export PDF). */}
      {!isZoomed && mode === 'review' && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <Button
            title={exporting ? 'Exporting…' : 'Export PDF'}
            onPress={handleExport}
            disabled={exporting}
            variant="payment"
            fullWidth
          />
        </View>
      )}
    </ScreenContainer>
  );
}

// SPT-342 — read-only mirror of EditableBox for Review mode. Plain
// text rendered on top of the cert image; matches the PDF exporter's
// flat output (auto-shrunk to fit, near-black on light grey, ✓ glyph
// for checked boxes). No drag, no input, no chrome.
function ReviewValue({
  field,
  value,
  imgWidth,
  imgHeight,
  colors,
}: {
  field: CertField;
  value: CertScalarValue;
  imgWidth: number;
  imgHeight: number;
  colors: ReturnType<typeof useColors>;
}) {
  if (!field.position) return null;
  const left = field.position.x * imgWidth;
  const top = field.position.y * imgHeight;
  const w = field.position.w * imgWidth;
  const h = field.position.h * imgHeight;
  if (field.type === 'checkbox') {
    if (value !== true) return null;
    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left,
          top,
          width: w,
          height: h,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="checkmark" size={Math.min(w, h) * 0.85} color={colors.text.primary} />
      </View>
    );
  }
  if (value === undefined || value === null || value === '') return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: w,
        height: h,
        justifyContent: 'center',
        paddingHorizontal: 2,
      }}
    >
      <Text numberOfLines={1} style={{ color: '#0d0d0d', fontSize: Math.max(9, h * 0.55) }}>
        {String(value)}
      </Text>
    </View>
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
  onDelete,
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
  onDelete: () => void;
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

  // Resize handle (bottom-right). Drags update w/h while keeping the
  // top-left anchored. Animated values drive the live size so the box
  // tracks the finger; commits to normalized field.position on release.
  const sizeDelta = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const MIN_W_PX = 28;
  const MIN_H_PX = 22;
  const resizeResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        sizeDelta.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: sizeDelta.x, dy: sizeDelta.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        const newWPx = Math.max(MIN_W_PX, width + g.dx);
        const newHPx = Math.max(MIN_H_PX, height + g.dy);
        const newW = Math.min(1 - pos.x, newWPx / imgWidth);
        const newH = Math.min(1 - pos.y, newHPx / imgHeight);
        onChangePosition({ x: pos.x, y: pos.y, w: newW, h: newH });
        sizeDelta.setValue({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => sizeDelta.setValue({ x: 0, y: 0 }),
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

  // Live width/height during resize: base value tracks the current
  // committed size; resize delta adds to it while the user drags.
  const baseW = useRef(new Animated.Value(width)).current;
  const baseH = useRef(new Animated.Value(height)).current;
  useEffect(() => {
    baseW.setValue(width);
    baseH.setValue(height);
  }, [width, height, baseW, baseH]);
  const animatedW = Animated.add(baseW, sizeDelta.x);
  const animatedH = Animated.add(baseH, sizeDelta.y);

  if (field.type === 'checkbox') {
    const checked = value === true;
    return (
      <Animated.View
        style={[
          overlayStyles.boxWrap,
          { left, top, width: animatedW, height: animatedH, transform: pan.getTranslateTransform() },
        ]}
      >
        <Pressable
          onPress={() => {
            onFocus();
            onChangeValue(!checked);
          }}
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
          // Tap = delete this field. Drag = move the box. PanResponder
          // only captures actual movement (>5px) so taps fall through.
          <Pressable
            onPress={onDelete}
            {...responder.panHandlers}
            style={overlayStyles.dragHandle}
            accessibilityRole="button"
            accessibilityLabel="Delete field"
          >
            <Ionicons name="close" size={12} color={colors.payment} />
          </Pressable>
        )}
        {focused && (
          <View {...resizeResponder.panHandlers} style={overlayStyles.resizeHandle} hitSlop={8}>
            <Ionicons name="resize-outline" size={10} color={colors.payment} />
          </View>
        )}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        overlayStyles.boxWrap,
        { left, top, width: animatedW, height: animatedH, transform: pan.getTranslateTransform() },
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
        // Tap = delete this field. Drag = move the box. PanResponder
        // only captures actual movement (>5px) so single taps fall
        // through to onPress. Type changes happen via the top picker.
        <Pressable
          onPress={onDelete}
          {...responder.panHandlers}
          style={overlayStyles.dragHandle}
          accessibilityRole="button"
          accessibilityLabel="Delete field"
        >
          <Ionicons name="close" size={12} color={colors.payment} />
        </Pressable>
      )}
      {focused && (
        <View
          {...resizeResponder.panHandlers}
          style={overlayStyles.resizeHandle}
          hitSlop={8}
          accessibilityRole="adjustable"
          accessibilityLabel="Resize field"
        >
          <Ionicons name="resize-outline" size={10} color={colors.payment} />
        </View>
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
  resizeHandle: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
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
      backgroundColor: '#ffffff',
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
    pageWrap: {
      position: 'relative',
      marginBottom: spacing.lg,
    },
    // SPT-341 — per-page pager bar sitting just below each page.
    // Centered row: ← chevron · "Page X of Y · ⋯" · → chevron (or
    // + on the last page, which opens the add-pages source sheet).
    pagerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      paddingTop: spacing.sm,
    },
    pagerArrow: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.bg.card,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.sm,
    },
    pagerArrowDisabled: {
      backgroundColor: colors.bg.input,
      shadowOpacity: 0,
      elevation: 0,
    },
    pagerLabelHit: {
      minWidth: 140,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pill,
      backgroundColor: colors.bg.card,
      ...shadows.sm,
    },
    pagerLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    bottomBar: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      backgroundColor: colors.bg.screen,
    },
    // SPT-342 — CamScanner-style bottom chrome: filter strip + action bar.
    camChrome: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      backgroundColor: colors.bg.screen,
    },
    filterStrip: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
      alignItems: 'center',
    },
    filterChip: {
      alignItems: 'center',
      gap: 4,
      width: 76,
    },
    filterChipActive: {
      // Selection is shown on the thumbnail + label; no chip-wide bg.
    },
    filterThumb: {
      width: 64,
      height: 64,
      borderRadius: radii.md,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    filterThumbActive: {
      borderColor: colors.payment,
      backgroundColor: 'rgba(0,122,255,0.08)',
    },
    filterThumbGlyph: {
      ...typography.h3,
      color: colors.text.tertiary,
    },
    filterLabel: {
      ...typography.caption,
      color: colors.text.secondary,
      textAlign: 'center',
    },
    filterLabelActive: {
      color: colors.payment,
      fontWeight: '600',
    },
    actionBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingHorizontal: spacing.sm,
      paddingTop: spacing.xs,
      paddingBottom: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
    },
    actionBtn: {
      alignItems: 'center',
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.xs,
      gap: 2,
      minWidth: 52,
    },
    actionIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionIconWrapPrimary: {
      backgroundColor: colors.payment,
    },
    actionLabel: {
      ...typography.caption,
      color: colors.text.secondary,
    },
    actionLabelPrimary: {
      color: colors.payment,
      fontWeight: '600',
    },
    // SPT-341 — pushed full-screen page header (chevron-back left,
    // TextInput title centred, right spacer to balance the layout).
    pageHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 58,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    pageHeaderBack: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageHeaderTitle: {
      flex: 1,
      ...typography.h3,
      color: colors.text.primary,
      marginHorizontal: spacing.md,
    },
    pageHeaderRightSpacer: {
      width: 34,
    },
    modeToggleRow: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.sm,
    },
    // SPT-343 — field-type picker. Horizontal scroll of pill chips,
    // each with icon + label. Selected one is filled with payment
    // blue; idle ones are card-tinted with primary text.
    typePickerScroll: {
      flexGrow: 0,
      maxHeight: 60,
    },
    typePickerRow: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.md,
      gap: spacing.sm,
      alignItems: 'center',
    },
    typePickerChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
      backgroundColor: colors.bg.card,
      gap: spacing.xs,
      ...shadows.sm,
    },
    typePickerChipActive: {
      backgroundColor: colors.payment,
    },
    typePickerChipLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    typePickerChipLabelActive: {
      color: '#fff',
    },
  });

// SPT-340 follow-up — chip with drag-to-place behaviour.
// - Tap (no movement): selects the type for the existing tap-to-drop
//   flow on the cert canvas.
// - Vertical drag (down toward the cert): captures the gesture, fires
//   onDragStart/Move/Release so the parent can show a floating ghost
//   and create the field at the release point. PanResponder only
//   grants on movement that's primarily vertical and >5px, so a
//   horizontal swipe to scroll the chip strip still wins.
function DraggableChip({
  type,
  icon,
  label,
  active,
  colors,
  styles,
  onSelect,
  onDragStart,
  onDragMove,
  onDragRelease,
}: {
  type: CertFieldType;
  icon: any;
  label: string;
  active: boolean;
  colors: ReturnType<typeof useColors>;
  styles: any;
  onSelect: () => void;
  onDragStart: (x: number, y: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDragRelease: (x: number, y: number) => void;
}) {
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: (e) => {
        onDragStart(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderMove: (e) => {
        onDragMove(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderRelease: (e) => {
        onDragRelease(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderTerminate: (e) => {
        onDragRelease(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
    }),
  ).current;

  return (
    <View {...responder.panHandlers}>
      <TouchableOpacity
        onPress={onSelect}
        activeOpacity={0.7}
        style={[styles.typePickerChip, active && styles.typePickerChipActive]}
        accessibilityRole="button"
        accessibilityLabel={`Add ${label} field`}
        accessibilityState={{ selected: active }}
      >
        <Ionicons name={icon} size={16} color={active ? '#fff' : colors.text.primary} />
        <Text style={[styles.typePickerChipLabel, active && styles.typePickerChipLabelActive]}>
          {label}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
