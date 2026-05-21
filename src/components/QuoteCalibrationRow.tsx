// SPT-84 — inline quote calibration. Taps record the electrician's
// correction as training signal into ai_learning.pricing_history so
// future AI quotes bias toward their actual price.

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { usePostHog } from 'posthog-react-native';
import { Job } from '../types/job';
import { recordPricingCalibration } from '../lib/learning';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing } from '../constants/spacing';
import { radii } from '../constants/radii';

const PRESETS: { label: string; pence: number }[] = [
  { label: '−£30', pence: -3000 },
  { label: '−£10', pence: -1000 },
  { label: 'Spot on', pence: 0 },
  { label: '+£10', pence: 1000 },
  { label: '+£30', pence: 3000 },
  { label: '+£50', pence: 5000 },
  { label: '+£100', pence: 10000 },
];

type Props = {
  job: Job;
  electricianId: string;
  onCalibrated?: (deltaPence: number) => void;
};

export default function QuoteCalibrationRow({ job, electricianId, onCalibrated }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const posthog = usePostHog();
  const [saving, setSaving] = useState<number | 'custom' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [customMode, setCustomMode] = useState(false);
  const [customValue, setCustomValue] = useState('');

  const jobType = job.quote.job_summary.split(/[.,\n]/)[0]?.trim() || 'this job';

  async function submit(deltaPence: number, reason?: string) {
    setSaving(deltaPence === 0 && reason ? 'custom' : deltaPence);
    try {
      await recordPricingCalibration(electricianId, {
        job: job,
        adjustmentPence: deltaPence,
        reason,
      });
      posthog?.capture('quote_calibrated', {
        job_id: job.id,
        delta_pence: deltaPence,
        ai_low: job.quote.total_estimate_low,
        ai_high: job.quote.total_estimate_high,
      });
      const confirmation =
        deltaPence === 0
          ? `Got it — future quotes like this one are on the right track.`
          : `Got it — future ${jobType.toLowerCase()} quotes will reflect this.`;
      setDone(confirmation);
      onCalibrated?.(deltaPence);
    } catch (e: any) {
      Alert.alert('Calibration failed', e?.message ?? 'Please try again.');
    } finally {
      setSaving(null);
    }
  }

  function submitCustom() {
    const pounds = parseFloat(customValue.replace(/[^0-9.-]/g, ''));
    if (Number.isNaN(pounds)) {
      Alert.alert('Enter a number', 'e.g. 750 or -50');
      return;
    }
    const aiMid = (job.quote.total_estimate_low + job.quote.total_estimate_high) / 2;
    const deltaPence = Math.round((pounds - aiMid) * 100);
    submit(deltaPence, `Actual: £${pounds.toFixed(2)}`);
    setCustomMode(false);
    setCustomValue('');
  }

  if (done) {
    return (
      <View style={styles.confirm}>
        <Text style={styles.confirmText}>{done}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Calibrate this quote</Text>
      <Text style={styles.subtitle}>
        Tell the AI what you'd actually charge. Every tap makes your future quotes sharper.
      </Text>
      <View style={styles.row}>
        {PRESETS.map((p) => (
          <TouchableOpacity
            key={p.label}
            style={[styles.btn, saving === p.pence && styles.btnActive]}
            onPress={() => submit(p.pence)}
            disabled={saving !== null}
            activeOpacity={0.7}
           accessibilityRole="button">
            {saving === p.pence ? (
              <ActivityIndicator size="small" color={colors.text.primary} />
            ) : (
              <Text style={styles.btnLabel}>{p.label}</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
      {customMode ? (
        <View style={styles.customWrap}>
          <Text style={styles.customLabel}>
            Total you'd actually quote (£)
          </Text>
          <Text style={styles.customHint}>
            AI estimated {`£${Math.round(job.quote.total_estimate_low)}–£${Math.round(job.quote.total_estimate_high)}`}
            {' · '}
            mid £{Math.round((job.quote.total_estimate_low + job.quote.total_estimate_high) / 2)}
          </Text>
          <View style={styles.customRow}>
            <Text style={styles.customPrefix}>£</Text>
            <TextInput
              style={styles.customInput}
              value={customValue}
              onChangeText={setCustomValue}
              placeholder={`e.g. ${Math.round((job.quote.total_estimate_low + job.quote.total_estimate_high) / 2)}`}
              placeholderTextColor={colors.text.tertiary}
              keyboardType="numeric"
              autoFocus
            />
            <TouchableOpacity
              style={styles.customSubmit}
              onPress={submitCustom}
              disabled={saving !== null}
              activeOpacity={0.7}
             accessibilityRole="button">
              {saving === 'custom' ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.customSubmitText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity onPress={() => setCustomMode(true)} style={styles.linkBtn} accessibilityRole="button">
          <Text style={styles.linkText}>Or type the price I'd actually quote →</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  wrap: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.label,
    color: colors.text.primary,
    fontWeight: '600',
  },
  subtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  btn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    minWidth: 64,
    alignItems: 'center',
  },
  btnActive: {
    backgroundColor: colors.bg.elevated ?? colors.bg.input,
  },
  btnLabel: {
    ...typography.labelSm,
    color: colors.text.primary,
    fontWeight: '600',
  },
  linkBtn: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
  },
  linkText: {
    ...typography.caption,
    color: colors.payment,
    fontWeight: '600',
  },
  customWrap: {
    marginTop: spacing.md,
  },
  customLabel: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '600',
    marginBottom: 2,
  },
  customHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  customPrefix: {
    ...typography.body,
    color: colors.text.tertiary,
  },
  customInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingVertical: spacing.sm,
  },
  customSubmit: {
    backgroundColor: colors.payment,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  customSubmitText: {
    ...typography.labelSm,
    color: colors.white,
    fontWeight: '600',
  },
  confirm: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  confirmText: {
    ...typography.caption,
    color: colors.status.success,
    fontWeight: '600',
  },
});
