// SPT-300 — universal search overlay. Replaces the old inline
// GlobalSearchBar (which sat at the top of every tab root). Triggered
// by a search-icon button in each tab's header; mounted via Modal so
// it can blur the underlying app + present a floating rounded card
// without being constrained by the tab's layout.
//
// Phase 1: searches leads (jobs) + certificates. Customers, electricians,
// and addresses are planned for Phase 2 — see SPT-300 description.
//
// Implementation choice: client-side fuzzy filter over data loaded on
// open. Each search-open does one round-trip per source (in parallel).
// For typical electrician dataset (hundreds of leads, dozens of certs)
// this is faster + simpler than a server-side search endpoint.

import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useAuth } from '../../contexts/AuthContext';
import { loadJobs } from '../../lib/storage';
import { loadEICRCertificates } from '../../lib/eicr-storage';
import { formatGBP } from '../../lib/utils';
import { CERTIFICATE_TYPE_INFO } from '../../types/certificate';
import ListRow, { paymentStatusToAvatarStatus, AvatarStatus } from './ListRow';
import type { Job } from '../../types/job';
import type { EICRCertificate } from '../../types/eicr';

// SPT-300 — match JobsListScreen + EICRListScreen formatDate (same
// 'en-GB day + month' format) so the search results read as direct
// echoes of their source tabs.
const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

type ResultLead = {
  kind: 'lead';
  id: string;
  title: string;
  subtitle: string;
  job: Job;
};

type ResultCert = {
  kind: 'cert';
  id: string;
  title: string;
  subtitle: string;
  cert: EICRCertificate;
};

type Result = ResultLead | ResultCert;

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onSelectLead?: (job: Job) => void;
  onSelectCert?: (cert: EICRCertificate) => void;
};

export default function GlobalSearchOverlay({
  visible,
  onDismiss,
  onSelectLead,
  onSelectCert,
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [certs, setCerts] = useState<EICRCertificate[]>([]);
  const [loading, setLoading] = useState(false);

  // Reset query + reload data each time the overlay opens. Fresh data
  // is cheap (two parallel queries) and avoids stale results from a
  // previous open.
  useEffect(() => {
    if (!visible) return;
    if (!user?.id) return;
    setQuery('');
    setLoading(true);
    let alive = true;
    Promise.all([loadJobs(user.id), loadEICRCertificates(user.id)]).then(
      ([js, cs]) => {
        if (!alive) return;
        setJobs(js);
        setCerts(cs);
        setLoading(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [visible, user?.id]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const leadHits: Result[] = jobs
      .filter((j) => {
        const name = j.quote?.customer_name?.toLowerCase() ?? '';
        const addr = j.quote?.customer_address?.toLowerCase() ?? '';
        const summary = j.quote?.job_summary?.toLowerCase() ?? '';
        return name.includes(q) || addr.includes(q) || summary.includes(q);
      })
      .slice(0, 20)
      .map((j) => ({
        kind: 'lead' as const,
        id: j.id,
        title: j.quote?.customer_name || 'Unnamed lead',
        subtitle: j.quote?.customer_address || j.quote?.job_summary || '—',
        job: j,
      }));

    const certHits: Result[] = certs
      .filter((c) => {
        const addr = c.installationAddress?.toLowerCase() ?? '';
        const occ = c.installationOccupier?.toLowerCase() ?? '';
        const num = c.certificateNumber?.toLowerCase() ?? '';
        return addr.includes(q) || occ.includes(q) || num.includes(q);
      })
      .slice(0, 20)
      .map((c) => ({
        kind: 'cert' as const,
        id: c.id ?? c.certificateNumber ?? '',
        title: c.installationOccupier || c.installationAddress || 'Untitled cert',
        subtitle: `${(c.certificateType ?? 'eicr').toUpperCase()} · ${c.installationAddress ?? 'No address'}`,
        cert: c,
      }));

    return [...leadHits, ...certHits];
  }, [query, jobs, certs]);

  const handleSelect = (r: Result) => {
    Keyboard.dismiss();
    if (r.kind === 'lead') onSelectLead?.(r.job);
    if (r.kind === 'cert') onSelectCert?.(r.cert);
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      {/* Backdrop — blurs the underlying app and absorbs taps to dismiss. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss}>
        <BlurView
          intensity={30}
          tint={colors.bg.screen === '#1C1C1E' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, styles.scrim]} />
      </Pressable>

      {/* Floating card — pressable inside doesn't bubble to the
          backdrop's dismiss handler. */}
      <View
        style={[
          styles.cardWrap,
          { paddingTop: insets.top + spacing.xxl },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.card}>
          <View style={styles.inputRow}>
            <Ionicons
              name="search"
              size={18}
              color={colors.text.tertiary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              value={query}
              onChangeText={setQuery}
              placeholder="Search leads, certificates…"
              placeholderTextColor={colors.text.tertiary}
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            <TouchableOpacity onPress={onDismiss} hitSlop={8} style={styles.closeBtn} accessibilityRole="button">
              <Ionicons name="close" size={18} color={colors.text.secondary} />
            </TouchableOpacity>
          </View>

          {query.trim().length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Search anything</Text>
              <Text style={styles.emptyBody}>
                Find leads or certificates by customer name, address, or job summary.
              </Text>
            </View>
          ) : loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.text.secondary} />
            </View>
          ) : results.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyBody}>No matches for "{query.trim()}".</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.resultsScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* SPT-300 — each result row uses the SAME <ListRow>
                  component the originating tab uses (JobsList for
                  leads, EICRList for certs). Lead rows show price +
                  date · urgency on the right; cert rows show cert-type
                  shortLabel + date. avatarStatus matches each source
                  so the user reads search results as direct echoes
                  of the tab they came from. */}
              {results.map((r) => {
                if (r.kind === 'lead') {
                  const job = r.job;
                  const name = job.quote?.customer_name || 'No name';
                  const address = job.quote?.customer_address || job.quote?.job_summary || '—';
                  const displayPrice =
                    job.invoiceAmount ??
                    job.officialQuote?.total_estimate_high ??
                    job.quote?.total_estimate_low ??
                    0;
                  const urgency = job.quote?.urgency || 'routine';
                  return (
                    <ListRow
                      key={`lead:${r.id}`}
                      title={name}
                      subtitle={address.length > 50 ? address.slice(0, 50) + '…' : address}
                      rightLabel={formatGBP(displayPrice)}
                      rightSublabel={`${formatDate(job.createdAt)} · ${urgency}`}
                      avatarInitials={getInitials(name)}
                      avatarStatus={paymentStatusToAvatarStatus(job.paymentStatus)}
                      onPress={() => handleSelect(r)}
                    />
                  );
                }
                const cert = r.cert;
                const name = cert.clientName || cert.installationOccupier || 'No name';
                const certType = CERTIFICATE_TYPE_INFO[cert.certificateType ?? 'eicr'];
                const certAvatarStatus: AvatarStatus =
                  cert.status === 'completed' ? 'paid'
                  : cert.status === 'in_progress' ? 'pending'
                  : 'none';
                return (
                  <ListRow
                    key={`cert:${r.id}`}
                    title={name}
                    subtitle={cert.installationAddress || cert.clientAddress || 'No address'}
                    rightLabel={certType.shortLabel}
                    rightSublabel={formatDate(cert.createdAt ?? Date.now())}
                    avatarInitials={getInitials(name)}
                    avatarStatus={certAvatarStatus}
                    onPress={() => handleSelect(r)}
                  />
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    // Soft dark wash over the blurred backdrop for extra contrast — the
    // BlurView alone reads as light on light backgrounds.
    scrim: {
      backgroundColor: 'rgba(0,0,0,0.18)',
    },
    cardWrap: {
      flex: 1,
      paddingHorizontal: layout.screenPadding,
    },
    card: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
      ...shadows.lg,
      maxHeight: '80%',
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    inputIcon: {
      marginRight: spacing.sm,
    },
    input: {
      ...typography.body,
      color: colors.text.primary,
      flex: 1,
      padding: 0,
    },
    closeBtn: {
      marginLeft: spacing.sm,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultsScroll: {
      maxHeight: 480,
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    resultIcon: {
      width: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultText: {
      flex: 1,
    },
    resultTitle: {
      ...typography.bodySm,
      color: colors.text.primary,
      fontWeight: '600',
    },
    resultSubtitle: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
    empty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xxxl,
      gap: spacing.sm,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    emptyBody: {
      ...typography.caption,
      color: colors.text.tertiary,
      textAlign: 'center',
    },
  });
