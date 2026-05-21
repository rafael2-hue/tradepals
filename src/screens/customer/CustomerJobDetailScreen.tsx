import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function CustomerJobDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { job: initialJob } = route.params;
  const [job, setJob] = useState<any>(initialJob);

  useEffect(() => {
    if (!initialJob?.id) return;
    supabase
      .from('jobs')
      .select('*')
      .eq('id', initialJob.id)
      .single()
      .then(({ data }) => {
        if (data) setJob(data);
      });
  }, [initialJob?.id]);

  const quote = job?.official_quote || job?.quote;
  const jobType = quote?.job_type || 'Electrical Work';
  const lineItems = quote?.line_items || quote?.lineItems || [];
  const total = job?.invoice_amount || quote?.total || quote?.total_high;
  const date = job?.created_at ? new Date(job.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const getStatusLabel = () => {
    if (job?.invoice_status === 'paid') return 'Paid';
    if (job?.invoice_status === 'sent') return 'Invoice Sent';
    if (job?.official_quote) return 'Official Quote';
    return 'AI Estimate';
  };

  const getStatusColor = () => {
    if (job?.invoice_status === 'paid') return colors.status.success;
    if (job?.invoice_status === 'sent') return colors.payment;
    return colors.text.secondary;
  };

  return (
    <ScreenContainer edges={['top']}>
      <ScreenHeader title="Job Detail" onBack={() => navigation.goBack()} />

      <View style={styles.statusCard}>
        <Text style={[styles.statusLabel, { color: getStatusColor() }]}>{getStatusLabel()}</Text>
        <Text style={styles.jobType}>{jobType}</Text>
        <Text style={styles.date}>{date}</Text>
      </View>

      {lineItems.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quote Breakdown</Text>
          {lineItems.map((item: any, i: number) => (
            <View key={i} style={styles.lineItem}>
              <Text style={styles.lineItemName} numberOfLines={2}>{item.description || item.name}</Text>
              <Text style={styles.lineItemPrice}>
                £{Number(item.price || item.cost || item.price_high || 0).toFixed(0)}
              </Text>
            </View>
          ))}
        </View>
      )}

      {total != null && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>£{Number(total).toFixed(2)}</Text>
        </View>
      )}

      {job?.invoice_status === 'sent' && job?.payment_url && (
        <TouchableOpacity
          style={styles.payButton}
          onPress={() => navigation.navigate('CustomerInvoice', { jobId: job.id })}
          activeOpacity={0.7}
         accessibilityRole="button">
          <Text style={styles.payButtonText}>View Invoice & Pay</Text>
        </TouchableOpacity>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  statusCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  statusLabel: {
    ...typography.captionBold,
    marginBottom: spacing.sm,
  },
  jobType: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  date: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  lineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  lineItemName: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  lineItemPrice: {
    ...typography.label,
    color: colors.text.primary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  totalLabel: {
    ...typography.h3,
    color: colors.text.primary,
  },
  totalAmount: {
    ...typography.h2,
    color: colors.payment,
  },
  payButton: {
    backgroundColor: colors.payment,
    borderRadius: radii.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    ...shadows.button,
  },
  payButtonText: {
    ...typography.button,
    color: colors.white,
  },
});
