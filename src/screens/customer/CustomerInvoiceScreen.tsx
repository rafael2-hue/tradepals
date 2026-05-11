import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, ScreenHeader, Button, Divider } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { markInvoicePaid } from '../../lib/storage';
import { formatGBP } from '../../lib/utils';
import { Quote } from '../../types/quote';

// Lazy-load Stripe (unavailable in Expo Go)
let useStripe: any = null;
try {
  useStripe = require('@stripe/stripe-react-native').useStripe;
} catch {
  console.log('[CustomerInvoice] Stripe not available');
}

export default function CustomerInvoiceScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const jobId: string | undefined = route.params?.jobId;
  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);

  const stripe = useStripe?.();

  useEffect(() => {
    if (jobId) loadInvoice();
  }, [jobId]);

  const loadInvoice = async () => {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        id,
        quote,
        official_quote,
        invoice_amount,
        invoice_status,
        invoice_sent_at,
        invoice_paid_at,
        payment_intent_id,
        commission_rate,
        electrician_id
      `)
      .eq('id', jobId)
      .single();

    if (error || !data) {
      setLoading(false);
      return;
    }

    // Fetch electrician name + full branding bundle (SPT-217 / SPT-232).
    // - logo_url: optional company logo (PNG/JPG) shown above name
    // - invoice_brand_color: primary — Pay button + letter-avatar bg
    // - invoice_secondary_color: divider lines + line work
    // - invoice_button_text: optional custom Pay button label
    // The select is public-read via RLS so the guest customer (no
    // auth) can pull these via the invoice URL.
    // SPT-235 — read invoice_logo_url (the customer-facing logo),
    // NOT logo_url (which is the electrician's in-app profile avatar).
    // Backfilled from logo_url for existing electricians by migration 031.
    const { data: elec } = await supabase
      .from('electricians')
      .select(
        'business_name, invoice_logo_url, invoice_brand_color, invoice_secondary_color, invoice_button_text',
      )
      .eq('id', data.electrician_id)
      .single();

    const e = elec as any;
    setInvoice({
      ...data,
      electrician_business_name: elec?.business_name || 'Your Electrician',
      logo_url: e?.invoice_logo_url ?? null,
      brand_color: e?.invoice_brand_color || '#007AFF',
      secondary_color: e?.invoice_secondary_color || '#0D0D0D',
      button_text: (e?.invoice_button_text || '').trim() || null,
    });
    setPaid(data.invoice_status === 'paid');
    setLoading(false);
  };

  const handlePay = async () => {
    if (!invoice || !stripe) {
      Alert.alert('Error', 'Payment is not available right now.');
      return;
    }

    setPaying(true);

    try {
      // Get the client secret for the payment intent
      // The payment intent was already created by the send-invoice edge function
      // We need to fetch it from Stripe via our edge function
      const { data, error } = await supabase.functions.invoke('create-payment-intent', {
        body: {
          amount: Math.round(invoice.invoice_amount * 100),
          currency: 'gbp',
          job_id: invoice.id,
          electrician_id: invoice.electrician_id,
        },
      });

      if (error || !data?.clientSecret) {
        // SPT-75 — log the real server error so future failures are
        // diagnosable. The user-facing copy stays friendly.
        if (error) {
          const { unwrapInvokeError } = require('../../lib/invoke-errors');
          const detail = await unwrapInvokeError(error);
          console.error('[CustomerInvoice] create-payment-intent failed:', detail);
        }
        Alert.alert('Error', 'Failed to prepare payment. Please try again.');
        setPaying(false);
        return;
      }

      // SPT-157 — explicitly enable Apple Pay + Google Pay so the
      // Payment Sheet surfaces card input AND wallet options to the
      // customer. Without these props, Apple/Google Pay are hidden
      // even when the underlying PaymentIntent supports them.
      const { error: initError } = await stripe.initPaymentSheet({
        paymentIntentClientSecret: data.clientSecret,
        merchantDisplayName: invoice.electrician_business_name,
        applePay: { merchantCountryCode: 'GB' },
        googlePay: {
          merchantCountryCode: 'GB',
          currencyCode: 'GBP',
          testEnv: __DEV__,
        },
        style: 'alwaysDark',
      });

      if (initError) {
        Alert.alert('Error', initError.message);
        setPaying(false);
        return;
      }

      const { error: presentError } = await stripe.presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment Failed', presentError.message);
        }
        setPaying(false);
        return;
      }

      // Payment successful — mark invoice as paid
      await markInvoicePaid(invoice.id);
      setPaid(true);
      Alert.alert('Payment Successful', 'Thank you! Your payment has been received.');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Payment failed. Please try again.');
    }

    setPaying(false);
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenContainer>
    );
  }

  if (!invoice) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Invoice" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <Ionicons name="receipt-outline" size={48} color={colors.text.tertiary} />
          <Text style={styles.notFoundText}>Invoice not found</Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const activeQuote: Quote = invoice.official_quote || invoice.quote;
  const customerName = activeQuote?.customer_name || 'Customer';
  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Invoice" onBack={() => navigation.goBack()} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Invoice Header — SPT-217 / SPT-232: company logo above the
            business name when set, else a letter-avatar in the
            electrician's primary brand colour. A 2px divider in the
            secondary brand colour sits below the header, matching the
            invoice-pdf.ts layout so the on-screen view feels like the
            same document the customer receives. */}
        <View style={styles.invoiceHeader}>
          {invoice.logo_url ? (
            <Image
              source={{ uri: invoice.logo_url }}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          ) : (
            <View
              style={[
                styles.brandCircle,
                { backgroundColor: invoice.brand_color || '#007AFF' },
              ]}
            >
              <Text style={styles.brandLetter}>
                {(invoice.electrician_business_name || 'B').trim().charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.businessName}>{invoice.electrician_business_name}</Text>
          <Text style={styles.invoiceDate}>
            Issued {formatDate(invoice.invoice_sent_at)}
          </Text>
          <View
            style={[
              styles.brandDivider,
              { backgroundColor: invoice.secondary_color || '#0D0D0D' },
            ]}
          />
        </View>

        {/* Amount Card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>
            {paid ? 'Amount Paid' : 'Amount Due'}
          </Text>
          <Text style={styles.amountValue}>
            {formatGBP(invoice.invoice_amount)}
          </Text>
          <View style={[styles.statusBadge, paid ? styles.statusPaid : styles.statusUnpaid]}>
            <Ionicons
              name={paid ? 'checkmark-circle' : 'time-outline'}
              size={14}
              color={paid ? colors.status.success : colors.status.warning}
            />
            <Text style={[styles.statusText, paid ? styles.statusTextPaid : styles.statusTextUnpaid]}>
              {paid ? 'Paid' : 'Payment Required'}
            </Text>
          </View>
        </View>

        {/* Job Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>JOB DETAILS</Text>
          <View style={styles.detailCard}>
            <Text style={styles.customerName}>For: {customerName}</Text>
            <Text style={styles.jobDescription}>{activeQuote?.job_summary || ''}</Text>
          </View>
        </View>

        {/* Breakdown */}
        {activeQuote?.line_items && activeQuote.line_items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>BREAKDOWN</Text>
            <View style={styles.breakdownCard}>
              {activeQuote.line_items.map((item, i) => (
                <View key={i} style={styles.breakdownRow}>
                  <Text style={styles.breakdownDesc}>{item.description}</Text>
                  <Text style={styles.breakdownCost}>
                    {formatGBP(item.estimated_cost)}
                  </Text>
                </View>
              ))}
              <Divider />
              <View style={styles.breakdownRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>
                  {formatGBP(invoice.invoice_amount)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Notes */}
        {activeQuote?.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>NOTES</Text>
            <Text style={styles.notesBody}>{activeQuote.notes}</Text>
          </View>
        ) : null}

        {/* Paid confirmation */}
        {paid && invoice.invoice_paid_at && (
          <View style={styles.paidConfirmation}>
            <Ionicons name="checkmark-circle" size={24} color={colors.status.success} />
            <Text style={styles.paidText}>
              Paid on {formatDate(invoice.invoice_paid_at)}
            </Text>
          </View>
        )}

        <View style={{ height: paid ? 60 : 200 }} />
      </ScrollView>

      {/* Pay Button — SPT-217 / SPT-232: backgroundColor overridden to
          the electrician's primary brand colour, label overridden by
          their custom invoice_button_text when set. */}
      {!paid && (
        <View style={styles.payBar}>
          <Button
            title={
              paying
                ? 'Processing...'
                : invoice.button_text || `Pay ${formatGBP(invoice.invoice_amount)}`
            }
            variant="payment"
            onPress={handlePay}
            disabled={paying}
            loading={paying}
            fullWidth
            style={{ backgroundColor: invoice.brand_color || '#007AFF' }}
            iconLeft={
              !paying ? (
                <Ionicons name="card-outline" size={18} color={colors.text.inverse} />
              ) : undefined
            }
          />
          <Text style={styles.payHint}>Secure payment powered by Stripe</Text>
        </View>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.xxxl,
  },
  notFoundText: {
    ...typography.body,
    color: colors.text.secondary,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
  },
  invoiceHeader: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  // SPT-217 / SPT-232 — header treatment.
  // - brandLogo: customer-uploaded company logo (max 56pt high)
  // - brandCircle: letter-avatar fallback when no logo
  // - brandDivider: 2pt line in the secondary brand colour, below
  brandLogo: {
    height: 56,
    width: 200,
    marginBottom: spacing.md,
  },
  brandCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandLetter: {
    ...typography.h2,
    color: '#FFFFFF',
    fontSize: 26,
  },
  brandDivider: {
    height: 2,
    width: '100%',
    marginTop: spacing.lg,
  },
  businessName: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  invoiceDate: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  amountCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: layout.cardPadding + spacing.sm,
    alignItems: 'center',
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  amountLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  amountValue: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  statusPaid: { backgroundColor: colors.statusBg.success },
  statusUnpaid: { backgroundColor: colors.statusBg.warning },
  statusText: { ...typography.labelSm },
  statusTextPaid: { color: colors.status.success },
  statusTextUnpaid: { color: colors.status.warning },
  section: { marginBottom: spacing.xl },
  sectionTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  detailCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.md,
    padding: layout.cardPadding,
    ...shadows.sm,
  },
  customerName: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  jobDescription: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 24,
  },
  breakdownCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.md,
    padding: layout.cardPadding,
    gap: spacing.md,
    ...shadows.sm,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownDesc: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  breakdownCost: { ...typography.label, color: colors.text.primary },
  totalLabel: { ...typography.h3, color: colors.text.primary },
  totalValue: { ...typography.h2, color: colors.text.primary },
  notesBody: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 24,
  },
  paidConfirmation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.statusBg.success,
    borderRadius: radii.md,
    padding: spacing.xl,
  },
  paidText: { ...typography.label, color: colors.status.success },
  payBar: {
    position: 'absolute',
    bottom: 108,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  payHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
});
