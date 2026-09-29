// SPT-86 — Stripe-style vertical timeline for job lifecycle events.
// Renders newest-first with a connector line between rows, an icon per
// event type, title + optional body + timestamp. Used in JobDetailScreen.

import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { JobEvent, JobEventType } from '../types/job-event';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing } from '../constants/spacing';

type IconSpec = {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
};

// SPT-183 sweep — was a module-level static record using the static
// `import { colors }`. That froze the icon palette to LIGHT regardless
// of theme, so every event row in dark mode used light-mode bg/text
// colours. Rebuilt as a factory so dark mode pulls the dark statusBg
// + status tokens.
const buildIconMap = (
  colors: ReturnType<typeof useColors>,
): { default: IconSpec; byType: Record<JobEventType, IconSpec> } => ({
  default: {
    name: 'ellipse',
    color: colors.text.secondary,
    bg: colors.bg.input,
  },
  byType: {
    lead_created: { name: 'sparkles', color: colors.text.primary, bg: colors.bg.input },
    quote_sent: { name: 'paper-plane', color: colors.text.primary, bg: colors.bg.input },
    quote_accepted: { name: 'checkmark-circle', color: colors.status.success, bg: colors.statusBg.success },
    invoice_sent: { name: 'receipt', color: colors.payment, bg: colors.bg.input },
    invoice_link_clicked: { name: 'eye', color: colors.payment, bg: colors.bg.input },
    payment_started: { name: 'time', color: colors.status.warning, bg: colors.statusBg.warning },
    payment_succeeded: { name: 'checkmark-circle', color: colors.status.success, bg: colors.statusBg.success },
    payment_failed: { name: 'alert-circle', color: colors.status.error, bg: colors.statusBg.error },
    payout_held: { name: 'hourglass', color: colors.status.warning, bg: colors.statusBg.warning },
    payout_sent: { name: 'cash', color: colors.status.success, bg: colors.statusBg.success },
    referrer_payout_sent: { name: 'people', color: colors.status.success, bg: colors.statusBg.success },
    refund_initiated: { name: 'arrow-undo', color: colors.status.error, bg: colors.statusBg.error },
    refund_reversed: { name: 'swap-horizontal', color: colors.status.error, bg: colors.statusBg.error },
    certificate_linked: { name: 'document-text', color: colors.text.primary, bg: colors.bg.input },
    job_completed: { name: 'checkmark-done', color: colors.status.success, bg: colors.statusBg.success },
    referral_claimed: { name: 'gift', color: colors.payment, bg: colors.bg.input },
    referral_sent: { name: 'arrow-forward-circle', color: colors.text.primary, bg: colors.bg.input },
  },
});

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type RowProps = {
  event: JobEvent;
  isLast: boolean;
};

function TimelineRow({ event, isLast }: RowProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const iconMap = useMemo(() => buildIconMap(colors), [colors]);
  const icon = iconMap.byType[event.type] ?? iconMap.default;
  return (
    <View style={styles.row}>
      <View style={styles.gutter}>
        <View style={[styles.iconCircle, { backgroundColor: icon.bg }]}>
          <Ionicons name={icon.name} size={14} color={icon.color} />
        </View>
        {!isLast && <View style={styles.connector} />}
      </View>
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        {event.body ? <Text style={styles.body}>{event.body}</Text> : null}
        <Text style={styles.timestamp}>{formatTimestamp(event.occurredAt)}</Text>
      </View>
    </View>
  );
}

type Props = {
  events: JobEvent[];
};

export default function ActivityTimeline({ events }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (events.length === 0) {
    return (
      <Text style={styles.empty}>
        No activity yet — events will appear here as this job moves through the pipeline.
      </Text>
    );
  }

  return (
    <View>
      {events.map((e, i) => (
        <TimelineRow key={e.id} event={e} isLast={i === events.length - 1} />
      ))}
    </View>
  );
}

const ICON_SIZE = 28;

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  gutter: {
    alignItems: 'center',
    width: ICON_SIZE,
  },
  iconCircle: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: {
    flex: 1,
    width: 1.5,
    backgroundColor: colors.border.light,
    marginTop: 2,
    marginBottom: 2,
  },
  content: {
    flex: 1,
    paddingBottom: spacing.lg,
  },
  title: {
    ...typography.bodySm,
    color: colors.text.primary,
    fontWeight: '600',
  },
  body: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  timestamp: {
    ...typography.tiny,
    color: colors.text.tertiary,
    marginTop: 4,
  },
  empty: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
});
