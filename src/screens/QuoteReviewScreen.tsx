import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { Quote } from '../types/quote';
import { Job, ConversationMessage } from '../types/job';
import { EquipmentHighlight } from '../types/detection';
import { saveJob } from '../lib/storage';
import { useElectricianContext } from '../hooks/useElectricianContext';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: '#FFE5E5', text: '#CC0000' },
  soon: { bg: '#FFF3E0', text: '#CC7A00' },
  routine: { bg: '#E8F5E9', text: '#2E7D32' },
};

export default function QuoteReviewScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const quote: Quote = route.params.quote;
  const transcript: ConversationMessage[] = route.params.transcript || [];
  const equipment: EquipmentHighlight[] = route.params.equipment || [];
  const source: 'live' | 'manual' = route.params.source || 'live';
  const [depositHeld, setDepositHeld] = useState(false);
  const [holdLoading, setHoldLoading] = useState(false);
  const jobRef = useRef<Job | null>(null);
  const { electricianId, businessName, isGuestMode } = useElectricianContext();

  const urgency = urgencyColors[quote.urgency] || urgencyColors.routine;

  useEffect(() => {
    const job: Job = {
      id: `job-${Date.now()}`,
      conversation: transcript,
      quote,
      equipment,
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      source,
    };
    jobRef.current = job;
    if (electricianId) saveJob(job, electricianId);
  }, []);

  const handleHoldDeposit = async () => {
    setHoldLoading(true);
    // TODO: Replace with real Stripe PaymentIntent creation
    // For now, simulate the hold
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setDepositHeld(true);
    setHoldLoading(false);
    if (jobRef.current && electricianId) {
      jobRef.current.paymentStatus = 'held';
      jobRef.current.amountPaid = quote.total_estimate_low;
      saveJob(jobRef.current, electricianId);
    }
  };

  const handleNewRequest = () => {
    navigation.popToTop();
  };

  if (depositHeld) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark" size={44} color={colors.white} />
          </View>
          <Text style={styles.successTitle}>Deposit Held</Text>
          <Text style={styles.successMessage}>
            Your card has been authorised for the amount below. You won't be
            charged until the work is complete. An electrician will be in touch
            within 24 hours.
          </Text>
          <Text style={styles.successAmount}>
            {'\u00A3'}
            {quote.total_estimate_low.toLocaleString()} - {'\u00A3'}
            {quote.total_estimate_high.toLocaleString()}
          </Text>
          <TouchableOpacity
            style={styles.newRequestButton}
            onPress={handleNewRequest}
          >
            <Text style={styles.newRequestButtonText}>New Request</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.accent} />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>Your Quote</Text>
        </View>

        {/* Urgency badge + summary */}
        <View style={styles.quoteHeader}>
          <View
            style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}
          >
            <Text style={[styles.urgencyText, { color: urgency.text }]}>
              {quote.urgency.charAt(0).toUpperCase() + quote.urgency.slice(1)}
            </Text>
          </View>
          <Text style={styles.timestamp}>{quote.timestamp}</Text>
        </View>

        <Text style={styles.customerName}>
          For: {quote.customer_name}
        </Text>

        {/* Job Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Assessment</Text>
          <Text style={styles.sectionBody}>{quote.job_summary}</Text>
        </View>

        {/* Line Items */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Breakdown</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDescription]}>
              Description
            </Text>
            <Text style={[styles.tableHeaderText, styles.colHours]}>
              Hours
            </Text>
            <Text style={[styles.tableHeaderText, styles.colCost]}>Cost</Text>
          </View>
          {quote.line_items.map((item, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.colDescription]}>
                {item.description}
              </Text>
              <Text style={[styles.tableCell, styles.colHours]}>
                {item.estimated_hours}h
              </Text>
              <Text style={[styles.tableCell, styles.colCost]}>
                {'\u00A3'}
                {item.estimated_cost.toLocaleString()}
              </Text>
            </View>
          ))}
        </View>

        {/* Total */}
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Estimated Total</Text>
          <Text style={styles.totalRange}>
            {'\u00A3'}
            {quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}
            {quote.total_estimate_high.toLocaleString()}
          </Text>
        </View>

        {/* Notes */}
        {quote.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={styles.sectionBody}>{quote.notes}</Text>
          </View>
        ) : null}

        {/* Disclaimer */}
        <Text style={styles.disclaimer}>
          * This is an estimate based on visual assessment via camera. Final
          pricing may vary following an on-site inspection.
        </Text>

        {/* Deposit Hold */}
        <View style={styles.paymentSection}>
          <Text style={styles.paymentNote}>
            Your card will be authorised for {'\u00A3'}
            {quote.total_estimate_low.toLocaleString()}. You won't be charged
            until the work is complete.
          </Text>

          <TouchableOpacity
            style={[styles.applePayButton, holdLoading && { opacity: 0.6 }]}
            onPress={handleHoldDeposit}
            disabled={holdLoading}
          >
            <Ionicons name="logo-apple" size={20} color={colors.white} style={{ marginRight: 4 }} />
            <Text style={styles.applePayText}>
              {holdLoading ? 'Processing...' : 'Confirm & Hold Deposit'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.cardPayButton, holdLoading && { opacity: 0.6 }]}
            onPress={handleHoldDeposit}
            disabled={holdLoading}
          >
            <Text style={styles.cardPayText}>
              {holdLoading ? 'Processing...' : 'Hold Deposit with Card'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.paymentSecure}>
            Your payment is secure. The hold will be released if the job is
            cancelled.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    justifyContent: 'center',
    marginRight: 2,
  },
  pageTitle: {
    fontSize: 17,
    fontWeight: '400',
    color: colors.accent,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  urgencyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  urgencyText: {
    fontSize: 13,
    fontWeight: '700',
  },
  timestamp: {
    fontSize: 13,
    color: colors.text.tertiary,
  },
  customerName: {
    fontSize: 15,
    color: colors.text.secondary,
    marginBottom: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 8,
  },
  sectionBody: {
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.separator,
  },
  tableHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  tableCell: {
    fontSize: 15,
    color: colors.text.primary,
  },
  colDescription: {
    flex: 1,
    paddingRight: 8,
  },
  colHours: {
    width: 50,
    textAlign: 'center',
  },
  colCost: {
    width: 70,
    textAlign: 'right',
  },
  totalCard: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  totalLabel: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  totalRange: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text.primary,
  },
  disclaimer: {
    fontSize: 13,
    color: colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 32,
  },
  paymentSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    paddingTop: 24,
  },
  paymentNote: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  applePayButton: {
    backgroundColor: colors.black,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 12,
  },
  applePayText: {
    fontSize: 19,
    fontWeight: '500',
    color: colors.white,
  },
  cardPayButton: {
    backgroundColor: colors.white,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.separator,
    marginBottom: 24,
  },
  cardPayText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
  },
  paymentSecure: {
    fontSize: 13,
    color: colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  // Success state
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.status.success,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 17,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 16,
  },
  successAmount: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 32,
  },
  newRequestButton: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  newRequestButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.white,
  },
});
