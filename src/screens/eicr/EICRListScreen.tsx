import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Keyboard,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../lib/supabase';
import { generateUUID } from '../../lib/utils';
import type { CertTemplateSchema, CertField, CertTable } from '../../types/cert-template';
import { exportFilledCertPdf } from '../../lib/cert-template-pdf';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, EmptyState, ListRow, ProfileAvatarButton, IconButton } from '../../components/ui';
import GlobalSearchOverlay from '../../components/ui/GlobalSearchOverlay';
import type { AvatarStatus } from '../../components/ui/ListRow';
import { MenuView } from '@react-native-menu/menu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EICRCertificate } from '../../types/eicr';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import { loadEICRCertificates, deleteEICRCertificate } from '../../lib/eicr-storage';
import { useAuth } from '../../contexts/AuthContext';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo } from '../../lib/subscription';
import { useScrollToHideTabBar } from '../../hooks/useScrollToHideTabBar';

// SPT-183 — factories take the live palette so the badges follow the
// active light/dark theme instead of being frozen to light at module init.
const buildConditionColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, { bg: string; text: string; label: string }> => ({
  satisfactory: { bg: colors.statusBg.success, text: colors.status.success, label: 'Satisfactory' },
  unsatisfactory: { bg: colors.statusBg.error, text: colors.status.error, label: 'Unsatisfactory' },
});

const buildStatusColors = (
  colors: ReturnType<typeof useColors>,
): Record<string, { bg: string; text: string; label: string }> => ({
  in_progress: { bg: colors.statusBg.warning, text: colors.status.warning, label: 'In Progress' },
  completed: { bg: colors.statusBg.success, text: colors.status.success, label: 'Completed' },
});

const TAB_ALL = 'All';
const TAB_EICR = 'EICR';
const TAB_EIC = 'EIC';
const TAB_MEIWC = 'MEIWC';
const TABS = [TAB_ALL, TAB_EICR, TAB_EIC, TAB_MEIWC];

// SPT-257 — sort + status filter persisted alongside the cert-type
// filter, mirroring the SPT-96 JobsList pattern.
type SortId = 'date-new' | 'date-old' | 'name-az' | 'name-za' | 'by-type' | 'by-status';
type StatusFilterId = 'all' | 'in_progress' | 'completed';

const SORT_STORAGE_KEY = 'eicr_list_sort';
const STATUS_FILTER_STORAGE_KEY = 'eicr_list_status_filter';
const TYPE_FILTER_STORAGE_KEY = 'eicr_list_type_filter';

const SORT_LABELS: Record<SortId, string> = {
  'date-new': 'Date (newest first)',
  'date-old': 'Date (oldest first)',
  'name-az': 'Name (A → Z)',
  'name-za': 'Name (Z → A)',
  'by-type': 'By type',
  // SPT-257 follow-up — groups by cert status (in progress → completed)
  // so the user can sweep through outstanding work without flicking
  // the chip row.
  'by-status': 'By status',
};

const STATUS_CHIPS: Array<{ id: StatusFilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

// SPT-257 — header now contains the search row PLUS a status-chip row.
// SPT-259 — 96pt (was 92). 4pt tiny bump so the chips have a little
// extra breathing room above the first row.
const HEADER_HEIGHT = 96;
const HEADER_HEIGHT_EMPTY = 52;

function formatTemplateDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// SPT-335 — shape we keep in state for the "My Templates" section.
type TemplateRow = {
  id: string;
  name: string;
  sourcePath: string;
  sourcePaths: string[];
  // SPT-339 — set when the template was ingested from an existing PDF.
  // Export uses this PDF as the page base so vector text + branding
  // survive instead of being redrawn from the rasterized image.
  originalPdfPath: string | null;
  sourceKind: 'image' | 'pdf';
  schema: CertTemplateSchema;
  createdAt: string;
  thumbUrl: string | null;
};

export default function EICRListScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const [certificates, setCertificates] = useState<EICRCertificate[]>([]);
  // SPT-335 — My Templates section. Each row is a saved scan template
  // (cert_templates) plus a signed thumbnail URL we mint on fetch.
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [openingTemplateId, setOpeningTemplateId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_ALL);
  // SPT-257 — sort + status filter state, persisted to AsyncStorage so
  // the user's choice sticks across navigation and app restarts.
  const [sortBy, setSortBy] = useState<SortId>('date-new');
  const [statusFilter, setStatusFilter] = useState<StatusFilterId>('all');
  // SPT-300 — search overlay state.
  const [searchOpen, setSearchOpen] = useState(false);

  // SPT-257 — restore persisted sort / filter choices once on mount.
  useEffect(() => {
    (async () => {
      const [savedSort, savedStatus, savedType] = await Promise.all([
        AsyncStorage.getItem(SORT_STORAGE_KEY),
        AsyncStorage.getItem(STATUS_FILTER_STORAGE_KEY),
        AsyncStorage.getItem(TYPE_FILTER_STORAGE_KEY),
      ]);
      if (savedSort && savedSort in SORT_LABELS) setSortBy(savedSort as SortId);
      if (savedStatus === 'all' || savedStatus === 'in_progress' || savedStatus === 'completed') {
        setStatusFilter(savedStatus);
      }
      if (savedType && TABS.includes(savedType)) setActiveTab(savedType);
    })();
  }, []);

  const persistSort = useCallback((next: SortId) => {
    setSortBy(next);
    AsyncStorage.setItem(SORT_STORAGE_KEY, next).catch(() => {});
  }, []);
  const persistStatusFilter = useCallback((next: StatusFilterId) => {
    setStatusFilter(next);
    AsyncStorage.setItem(STATUS_FILTER_STORAGE_KEY, next).catch(() => {});
  }, []);
  const persistTypeFilter = useCallback((next: string) => {
    setActiveTab(next);
    AsyncStorage.setItem(TYPE_FILTER_STORAGE_KEY, next).catch(() => {});
  }, []);

  // Persist deleted IDs for the session — prevents reappearance on tab switch
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const fetchCertificates = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadEICRCertificates(user.id);
    const deleted = deletedIdsRef.current;
    if (deleted.size > 0) {
      setCertificates(loaded.filter((c) => !deleted.has(c.id)));
    } else {
      setCertificates(loaded);
    }
  }, [user?.id]);

  // SPT-335 — pull saved scan templates + mint short-lived signed URLs
  // for their thumbnails. Image thumbnails preview directly; PDF
  // sources show a generic doc tile until we wire page-1 extraction.
  const fetchTemplates = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from('cert_templates')
      .select('id, name, source_path, source_paths, original_pdf_path, source_kind, fields, created_at')
      .eq('electrician_id', user.id)
      .order('created_at', { ascending: false });
    if (error) {
      console.warn('[EICRList] fetchTemplates failed:', error.message);
      return;
    }
    const rows = data ?? [];
    const withUrls = await Promise.all(
      rows.map(async (r) => {
        let thumbUrl: string | null = null;
        if (r.source_kind === 'image') {
          const { data: signed } = await supabase.storage
            .from('cert-templates')
            .createSignedUrl(r.source_path, 300);
          thumbUrl = signed?.signedUrl ?? null;
        }
        return {
          id: r.id,
          name: r.name,
          sourcePath: r.source_path,
          sourcePaths: (r.source_paths ?? [r.source_path]).filter(Boolean) as string[],
          originalPdfPath: (r as any).original_pdf_path ?? null,
          sourceKind: r.source_kind as 'image' | 'pdf',
          schema: (r.fields ?? { fields: [], tables: [] }) as CertTemplateSchema,
          createdAt: r.created_at,
          thumbUrl,
        } as TemplateRow;
      }),
    );
    setTemplates(withUrls);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchCertificates();
      fetchTemplates();
    }, [fetchCertificates, fetchTemplates]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchCertificates(), fetchTemplates()]);
    setRefreshing(false);
  };

  // SPT-335 — opening a saved template downloads the source from
  // Storage to local cache (FillCertScreen + PDF export expect a
  // file:// URI, not a signed https:// one), then navigates with a
  // fresh fill row.
  const openTemplate = async (t: TemplateRow) => {
    if (openingTemplateId) return;
    setOpeningTemplateId(t.id);
    try {
      // SPT-338 — download every page to local cache (file:// URIs
      // are what pdf-lib + FileSystem.readAsStringAsync expect).
      const paths = t.sourcePaths.length > 0 ? t.sourcePaths : [t.sourcePath];
      const localUris: string[] = [];
      for (let i = 0; i < paths.length; i++) {
        const { data: signed, error } = await supabase.storage
          .from('cert-templates')
          .createSignedUrl(paths[i], 300);
        if (error || !signed?.signedUrl) {
          throw new Error(error?.message ?? 'Could not access template source');
        }
        // Derive the on-disk extension from the storage path, not the
        // legacy source_kind — SPT-339 PDFs are rasterized to JPG pages
        // so source_paths[i] for a PDF-source template is .jpg.
        const ext = (paths[i].split('.').pop() ?? 'jpg').toLowerCase();
        const localUri = `${FileSystem.cacheDirectory}cert_template_${t.id}_p${i}.${ext}`;
        const dl = await FileSystem.downloadAsync(signed.signedUrl, localUri);
        if (dl.status >= 400) throw new Error(`Download failed (${dl.status})`);
        localUris.push(dl.uri);
      }

      // SPT-339 — pull the original PDF too if one exists, so export
      // can use it as the vector page base.
      let originalPdfLocalUri: string | null = null;
      if (t.originalPdfPath) {
        const { data: pdfSigned, error: pdfErr } = await supabase.storage
          .from('cert-templates')
          .createSignedUrl(t.originalPdfPath, 300);
        if (!pdfErr && pdfSigned?.signedUrl) {
          const pdfLocal = `${FileSystem.cacheDirectory}cert_template_${t.id}_original.pdf`;
          const pdfDl = await FileSystem.downloadAsync(pdfSigned.signedUrl, pdfLocal);
          if (pdfDl.status < 400) originalPdfLocalUri = pdfDl.uri;
        }
      }

      const { data: row } = await supabase
        .from('cert_templates')
        .select('values')
        .eq('id', t.id)
        .maybeSingle();
      const savedValues = (row?.values as any) ?? { fields: {}, tables: {} };
      navigation.navigate('CertEditor', {
        templateId: t.id,
        templateName: t.name,
        sourceUris: localUris,
        originalPdfUri: originalPdfLocalUri,
        existingFields: t.schema.fields ?? [],
        existingValues: savedValues,
        // SPT-340 — restore prior per-page rotation choices.
        existingPageRotations: t.schema.pageRotations ?? [],
      });
    } catch (e: any) {
      Alert.alert('Could not open template', e?.message ?? 'Unknown error');
    } finally {
      setOpeningTemplateId(null);
    }
  };

  // SPT-344 — rename template via inline prompt. Persists to
  // cert_templates.name and refreshes the local list.
  const handleRenameTemplate = (t: TemplateRow) => {
    Alert.prompt(
      'Rename template',
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async (next?: string) => {
            const trimmed = (next ?? '').trim();
            if (!trimmed || trimmed === t.name) return;
            setTemplates((prev) =>
              prev.map((x) => (x.id === t.id ? { ...x, name: trimmed } : x)),
            );
            const { error } = await supabase
              .from('cert_templates')
              .update({ name: trimmed })
              .eq('id', t.id);
            if (error) {
              console.warn('[EICRList] rename failed:', error.message);
              fetchTemplates();
            }
          },
        },
      ],
      'plain-text',
      t.name,
    );
  };

  // SPT-344 — share template by opening it and exporting the PDF.
  // Reuses the existing openTemplate download + the pdf-lib exporter
  // so we don't duplicate the fetch/rasterize/sign-url pipeline.
  const handleShareTemplate = async (t: TemplateRow) => {
    try {
      // Download every page + the original PDF (if any) to local cache.
      const paths = t.sourcePaths.length > 0 ? t.sourcePaths : [t.sourcePath];
      const localUris: string[] = [];
      for (let i = 0; i < paths.length; i++) {
        const { data: signed, error } = await supabase.storage
          .from('cert-templates')
          .createSignedUrl(paths[i], 300);
        if (error || !signed?.signedUrl) {
          throw new Error(error?.message ?? 'Could not access template source');
        }
        const ext = (paths[i].split('.').pop() ?? 'jpg').toLowerCase();
        const localUri = `${FileSystem.cacheDirectory}cert_template_${t.id}_p${i}.${ext}`;
        const dl = await FileSystem.downloadAsync(signed.signedUrl, localUri);
        if (dl.status >= 400) throw new Error(`Download failed (${dl.status})`);
        localUris.push(dl.uri);
      }
      let originalPdfLocalUri: string | null = null;
      if (t.originalPdfPath) {
        const { data: pdfSigned } = await supabase.storage
          .from('cert-templates')
          .createSignedUrl(t.originalPdfPath, 300);
        if (pdfSigned?.signedUrl) {
          const local = `${FileSystem.cacheDirectory}cert_template_${t.id}_original.pdf`;
          const dl = await FileSystem.downloadAsync(pdfSigned.signedUrl, local);
          if (dl.status < 400) originalPdfLocalUri = dl.uri;
        }
      }
      const { data: row } = await supabase
        .from('cert_templates')
        .select('values')
        .eq('id', t.id)
        .maybeSingle();
      const savedValues = (row?.values as any) ?? { fields: {}, tables: {} };
      await exportFilledCertPdf({
        templateName: t.name,
        sourceUris: localUris,
        originalPdfUri: originalPdfLocalUri,
        pageRotations: t.schema.pageRotations ?? [],
        fields: t.schema.fields ?? [],
        tables: t.schema.tables ?? [],
        values: savedValues,
      });
    } catch (e: any) {
      Alert.alert('Could not share template', e?.message ?? 'Unknown error');
    }
  };

  const handleDeleteTemplate = (t: TemplateRow) => {
    Alert.alert(
      'Delete template?',
      `"${t.name}" and any fills made with it will be removed. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setTemplates((prev) => prev.filter((x) => x.id !== t.id));
            // Cascade is set on cert_template_fills.template_id, so the
            // fills row gets removed automatically by Postgres. Source
            // image stays in Storage; cleanup is a follow-up.
            const { error } = await supabase
              .from('cert_templates')
              .delete()
              .eq('id', t.id);
            if (error) {
              console.warn('[EICRList] template delete failed:', error.message);
              fetchTemplates();
            }
          },
        },
      ],
    );
  };

  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const handleDelete = (cert: EICRCertificate) => {
    Alert.alert(
      'Delete EICR',
      `Are you sure you want to delete the EICR for ${cert.installationAddress || 'this address'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            deletedIdsRef.current.add(cert.id);
            setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
            swipeableRefs.current.get(cert.id)?.close();
            const success = await deleteEICRCertificate(cert.id, user?.id);
            if (!success) {
              // Server delete failed — remove from deleted set and refetch
              deletedIdsRef.current.delete(cert.id);
              fetchCertificates();
            }
          },
        },
      ],
    );
  };

  const renderRightActions = (cert: EICRCertificate) => {
    return (
      <View style={styles.swipeActions}>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => handleDelete(cert)}
        >
          <Ionicons name="trash-outline" size={20} color={colors.white} />
          <Text style={styles.swipeActionText}>Delete</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const filteredCertificates = useMemo(() => {
    // SPT-206 v3 — in-list search-string filter removed; GlobalSearchBar
    // navigates straight to the matching cert.
    // SPT-257 — status chips (All / In Progress / Completed) + cert-type
    // menu filter + sort all compose here. Cert-type stays a separate
    // axis from status so the user can e.g. see only "In Progress EICRs".
    let result = certificates;

    // Status filter (from chips row).
    if (statusFilter === 'in_progress') result = result.filter((c) => c.status === 'in_progress');
    else if (statusFilter === 'completed') result = result.filter((c) => c.status === 'completed');

    // Cert-type filter (from sliders menu Filter group).
    if (activeTab === TAB_EICR) result = result.filter((c) => (c.certificateType ?? 'eicr') === 'eicr');
    else if (activeTab === TAB_EIC) result = result.filter((c) => c.certificateType === 'eic');
    else if (activeTab === TAB_MEIWC) result = result.filter((c) => c.certificateType === 'meiwc');

    // Sort (from sliders menu Sort group). Always returns a NEW array so
    // the FlatList sees a fresh reference.
    const sorted = [...result];
    switch (sortBy) {
      case 'date-new':
        sorted.sort((a, b) => b.createdAt - a.createdAt);
        break;
      case 'date-old':
        sorted.sort((a, b) => a.createdAt - b.createdAt);
        break;
      case 'name-az':
        sorted.sort((a, b) => (a.clientName || '').localeCompare(b.clientName || ''));
        break;
      case 'name-za':
        sorted.sort((a, b) => (b.clientName || '').localeCompare(a.clientName || ''));
        break;
      case 'by-type': {
        const order = { eicr: 0, eic: 1, meiwc: 2 } as Record<string, number>;
        sorted.sort((a, b) => {
          const ta = order[(a.certificateType ?? 'eicr')] ?? 99;
          const tb = order[(b.certificateType ?? 'eicr')] ?? 99;
          if (ta !== tb) return ta - tb;
          return b.createdAt - a.createdAt;
        });
        break;
      }
      case 'by-status': {
        // SPT-257 follow-up — in_progress first, then completed,
        // newest-first within each bucket.
        const order = { in_progress: 0, completed: 1 } as Record<string, number>;
        sorted.sort((a, b) => {
          const sa = order[a.status] ?? 99;
          const sb = order[b.status] ?? 99;
          if (sa !== sb) return sa - sb;
          return b.createdAt - a.createdAt;
        });
        break;
      }
    }
    return sorted;
  }, [certificates, activeTab, statusFilter, sortBy]);

  // SPT-257 — sliders menu now exposes two grouped sections (Sort +
  // Filter by type), mirroring the SPT-96 JobsList pattern. Status
  // filter lives in the chips row instead of the menu.
  const menuActions = useMemo(
    () => [
      {
        id: 'sort',
        title: 'Sort',
        displayInline: true,
        subactions: (Object.keys(SORT_LABELS) as SortId[]).map((id) => ({
          id: `sort:${id}`,
          title: SORT_LABELS[id],
          state: (sortBy === id ? 'on' : 'off') as 'on' | 'off',
        })),
      },
      {
        id: 'type',
        title: 'Filter by type',
        displayInline: true,
        subactions: TABS.map((t) => ({
          id: `type:${t}`,
          title: t,
          state: (activeTab === t ? 'on' : 'off') as 'on' | 'off',
        })),
      },
    ],
    [sortBy, activeTab],
  );

  // SPT-257 — red dot appears whenever any of the three axes is set
  // away from its default (Newest first / All types / All statuses).
  const filterIsActive =
    sortBy !== 'date-new' || activeTab !== TAB_ALL || statusFilter !== 'all';

  const getStatusColor = (status: string): string => {
    if (status === 'in_progress') return colors.status.warning;
    if (status === 'completed') return colors.status.success;
    return colors.border.default;
  };

  // SPT-183 — rebuild palette-driven label maps when theme flips.
  const statusColors = buildStatusColors(colors);
  const conditionColors = buildConditionColors(colors);

  const renderCertificate = ({ item, index }: { item: EICRCertificate; index: number }) => {
    const status = statusColors[item.status] || statusColors.in_progress;
    const certType = CERTIFICATE_TYPE_INFO[item.certificateType ?? 'eicr'];

    // SPT-221 — match JobsList row treatment: avatarInitials drawn
    // from the client name (same as JobsList builds from quote
    // customer_name). The old left-edge statusColor bar is dropped
    // — the cert-status badge on the right already carries the
    // state signal, the bar duplicated it.
    // SPT-250 polish — avatarStatus IS now used, mapping cert
    // statuses onto the existing avatar shape vocabulary so the
    // overlay reads as a real status signal instead of the generic
    // forward-arrow fallback. Completed = green circle (matches
    // "paid"/done), in_progress = orange ring (matches "pending").
    const certAvatarStatus: AvatarStatus =
      item.status === 'completed' ? 'paid'
      : item.status === 'in_progress' ? 'pending'
      : 'none';
    const name = item.clientName || 'No name';
    const initials =
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || '?';

    return (
      <Swipeable
        ref={(ref: Swipeable | null) => {
          if (ref) swipeableRefs.current.set(item.id, ref);
        }}
        renderRightActions={() => renderRightActions(item)}
        overshootRight={false}
      >
        <ListRow
          title={name}
          subtitle={item.installationAddress || item.clientAddress || 'No address'}
          rightLabel={certType.shortLabel}
          rightSublabel={formatDate(item.createdAt)}
          avatarInitials={initials}
          avatarStatus={certAvatarStatus}
          onPress={() => {
            // SPT-291 — in-progress (draft) certs reopen as a pageSheet
            // pop-up form (same surface as the "+ New" FAB), so the
            // editing experience is consistent. Completed certs push
            // as a normal page so the read-only review view has back
            // chevron + ellipsis chrome and doesn't feel like another
            // edit session.
            const route = item.status === 'completed' ? 'EICRSectionHub' : 'NewCertificate';
            navigation.navigate(route, { certificate: item, certificateType: item.certificateType ?? 'eicr' });
          }}
          separator={true}
        />
      </Swipeable>
    );
  };

  const headerHeightForState = certificates.length === 0 ? HEADER_HEIGHT_EMPTY : HEADER_HEIGHT;

  // SPT-335 — "My Templates" section. Always renders (even when there
  // are no templates yet) so the user has a discoverable surface above
  // their cert list. Tap a row -> opens FillCertScreen with a fresh
  // fill from that template.
  const templatesSection = (
    <View style={styles.templatesSection}>
      <View style={styles.templatesHeaderRow}>
        <Text style={styles.templatesSectionLabel}>My Templates</Text>
        {templates.length > 0 && (
          <Text style={styles.templatesCount}>{templates.length}</Text>
        )}
      </View>
      {templates.length === 0 ? (
        <View style={styles.templatesEmpty}>
          <Text style={styles.templatesEmptyText}>
            Tap + at the top, choose New Certificate → Scan a cert to create a reusable template.
          </Text>
        </View>
      ) : (
        templates.map((t) => (
          <View key={t.id} style={styles.templateCard}>
            <TouchableOpacity
              style={styles.templateCardTap}
              activeOpacity={0.7}
              onPress={() => openTemplate(t)}
              accessibilityRole="button"
              accessibilityLabel={t.name}
              disabled={!!openingTemplateId}
            >
              <View style={styles.templateThumb}>
                {t.thumbUrl ? (
                  <Image
                    source={{ uri: t.thumbUrl }}
                    style={StyleSheet.absoluteFillObject}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="document-text-outline" size={22} color={colors.text.tertiary} />
                )}
              </View>
              <View style={styles.templateBody}>
                <Text style={styles.templateName} numberOfLines={1}>{t.name}</Text>
                <Text style={styles.templateMeta} numberOfLines={1}>
                  {(t.schema.fields?.length ?? 0) + (t.schema.tables?.length ?? 0)} fields · {formatTemplateDate(t.createdAt)}
                </Text>
              </View>
              {openingTemplateId === t.id && (
                <ActivityIndicator size="small" color={colors.text.secondary} />
              )}
            </TouchableOpacity>
            {/* SPT-344 — UIMenu trigger. Rename / Share / Delete.
                Matches the JobsList row pattern (@react-native-menu/menu). */}
            <MenuView
              title={t.name}
              onPressAction={({ nativeEvent }) => {
                if (nativeEvent.event === 'rename') handleRenameTemplate(t);
                else if (nativeEvent.event === 'share') handleShareTemplate(t);
                else if (nativeEvent.event === 'delete') handleDeleteTemplate(t);
              }}
              actions={[
                { id: 'rename', title: 'Rename', image: 'pencil' },
                { id: 'share', title: 'Share PDF', image: 'square.and.arrow.up' },
                {
                  id: 'delete',
                  title: 'Delete',
                  image: 'trash',
                  attributes: { destructive: true },
                },
              ]}
              shouldOpenOnLongPress={false}
            >
              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.templateMenuBtn}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Template options"
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={colors.text.secondary} />
              </TouchableOpacity>
            </MenuView>
          </View>
        ))
      )}
    </View>
  );

  const showEmptyScreen = certificates.length === 0 && templates.length === 0;

  return (
    <ScreenContainer scroll={false} padded={false} edges={[]}>
      {showEmptyScreen ? (
        <View style={[styles.emptyWrapper, { paddingTop: insets.top + headerHeightForState }]}>
          {templatesSection}
          <EmptyState
            icon="document-text-outline"
            title="No Certificates Yet"
            message="Voice-fill an EICR, EIC, or MEIWC. Export to BS 7671 PDF."
          />
        </View>
      ) : (
        <FlatList
          data={filteredCertificates}
          keyExtractor={(item) => item.id}
          renderItem={renderCertificate}
          ListHeaderComponent={templatesSection}
          contentContainerStyle={[styles.listContent, { paddingTop: insets.top + headerHeightForState }]}
          {...hideOnScroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.text.tertiary}
            />
          }
        />
      )}

      {/* SPT-206 v3 — Floating BlurView header overlay (iOS nav-bar style).
          SPT-257 — sliders menu now exposes grouped Sort + Filter
          (cert type) options, mirroring the JobsList SPT-96 pattern.
          Status filter (All / In Progress / Completed) is surfaced as
          a chip row directly below the search bar for one-tap access. */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top }]}>
        <BlurView
          intensity={50}
          tint={colors.bg.screen === '#FFFFFF' || colors.bg.screen === '#F7F8FA' ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
          style={StyleSheet.absoluteFill}
        />
        {/* SPT-300 — replaced inline GlobalSearchBar with a tight
            avatar + filter + search-icon row. */}
        <View style={styles.headerRow}>
          <ProfileAvatarButton />
          <View style={{ flex: 1 }} />
          {certificates.length > 0 && (
            <View
              onStartShouldSetResponder={() => {
                Keyboard.dismiss();
                return false;
              }}
            >
              <MenuView
                title="Certs list"
                onPressAction={({ nativeEvent }) => {
                  const [kind, id] = nativeEvent.event.split(':');
                  if (kind === 'sort') persistSort(id as SortId);
                  if (kind === 'type') persistTypeFilter(id);
                }}
                shouldOpenOnLongPress={false}
                actions={menuActions}
              >
                <IconButton accessibilityLabel="Sort and filter">
                  <Ionicons name="options-outline" size={18} color={colors.text.primary} />
                  {filterIsActive && <View style={styles.menuBtnBadge} />}
                </IconButton>
              </MenuView>
            </View>
          )}
          <IconButton onPress={() => setSearchOpen(true)} accessibilityLabel="Search">
            <Ionicons name="search" size={18} color={colors.text.primary} />
          </IconButton>
        </View>

        {/* SPT-257 — status filter chips. Each chip carries its status
            shape (filled green / orange ring / neutral) plus a label.
            Active chip gets a tinted background + bold text. */}
        {certificates.length > 0 && (
          <View style={styles.chipsRow}>
            {STATUS_CHIPS.map(({ id, label }) => {
              const active = statusFilter === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => persistStatusFilter(id)}
                  activeOpacity={0.7}
                  style={[
                    styles.statusChip,
                    active && id === 'all' && styles.statusChipAllActive,
                    active && id === 'in_progress' && styles.statusChipInProgressActive,
                    active && id === 'completed' && styles.statusChipCompletedActive,
                  ]}
                >
                  {id === 'completed' && (
                    <View style={styles.shapeCompleted} />
                  )}
                  {id === 'in_progress' && (
                    <View style={styles.shapeInProgress} />
                  )}
                  <Text
                    style={[
                      styles.statusChipLabel,
                      active && id === 'all' && styles.statusChipLabelOnDark,
                      active && id !== 'all' && styles.statusChipLabelActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      <GlobalSearchOverlay
        visible={searchOpen}
        onDismiss={() => setSearchOpen(false)}
        onSelectLead={(job) =>
          (navigation as any).navigate('Jobs', { screen: 'JobDetail', params: { job } })
        }
        onSelectCert={(cert) =>
          (navigation as any).navigate('EICRSectionHub', {
            certificate: cert,
            certificateType: cert.certificateType ?? 'eicr',
          })
        }
      />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-206 v3 — floating BlurView overlay sitting above the scroll
  // content. Position absolute so content scrolls behind it. The
  // BlurView fills the entire overlay (StyleSheet.absoluteFill).
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: layout.screenPadding,
    // Tiny breathing room between the chip strip and the first row.
    paddingBottom: spacing.sm,
    zIndex: 10,
  },
  // SPT-206 v3 follow — overflow menu button on the right (matches
  // JobsList exactly so the two tabs share the same visual language).
  headerMenuBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  menuBtnBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.status.error,
    borderWidth: 1.5,
    borderColor: colors.bg.screen,
  },
  // SPT-257 — status chip row sits below the search bar.
  // SPT-257 follow-up v2 — give the chips proper breathing room under
  // the search bar (was too tight at spacing.xs). spacing.md feels
  // visually coherent against the GlobalSearchBar's own padding.
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  // SPT-257 follow-up — borderless chips with a soft shadow so they read
  // as floating tappables (matches SPT-229 "no hairline border" rule).
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bg.card,
    ...shadows.sm,
  },
  statusChipAllActive: {
    backgroundColor: colors.text.primary,
  },
  statusChipInProgressActive: {
    backgroundColor: colors.statusBg.warning,
  },
  statusChipCompletedActive: {
    backgroundColor: colors.statusBg.success,
  },
  statusChipLabel: {
    ...typography.captionBold,
    color: colors.text.secondary,
  },
  statusChipLabelActive: {
    color: colors.text.primary,
  },
  statusChipLabelOnDark: {
    color: colors.bg.card,
  },
  // SPT-257 — small status shape glyphs that sit on the left of each
  // chip, mirroring the avatar overlay vocabulary used on the rows.
  shapeCompleted: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.status.success,
  },
  shapeInProgress: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
    borderColor: colors.status.warning,
    backgroundColor: 'transparent',
  },
  emptyWrapper: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
  },
  // SPT-335 — My Templates section (sits above the cert list).
  templatesSection: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  templatesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  templatesSectionLabel: {
    ...typography.overline,
    color: colors.text.secondary,
    letterSpacing: 1,
  },
  templatesCount: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  templatesEmpty: {
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border.light,
  },
  templatesEmptyText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.xs,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.card,
    ...shadows.sm,
  },
  templateCardTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
  },
  templateMenuBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  templateThumb: {
    width: 48,
    height: 56,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateBody: {
    flex: 1,
  },
  templateName: {
    ...typography.label,
    color: colors.text.primary,
  },
  templateMeta: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  listTitle: {
    ...typography.h2,
    color: colors.text.primary,
    flex: 1,
  },
  // SPT-206 v2 — search bar inline with avatar (matches JobsListScreen).
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    height: 36,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 2,
    marginLeft: spacing.xs,
  },
  listContent: {
    paddingBottom: 120,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  statusBadgeText: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  swipeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  deleteAction: {
    backgroundColor: colors.status.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
    borderRadius: radii.xs,
  },
  swipeActionText: {
    color: colors.white,
    ...typography.overline,
    fontSize: 10,
    marginTop: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  comingSoonBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.statusBg.warning,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  comingSoonText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 18,
  },
});
