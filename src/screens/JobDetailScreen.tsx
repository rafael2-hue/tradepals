import React from 'react';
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
import { Job } from '../types/job';

const urgencyColors: Record<string, { bg: string; text: string }> = {
  urgent: { bg: '#FFE5E5', text: '#CC0000' },
  soon: { bg: '#FFF3E0', text: '#CC7A00' },
  routine: { bg: '#E8F5E9', text: '#2E7D32' },
};

const concernColors: Record<string, string> = {
  none: colors.text.secondary,
  minor: '#CC7A00',
  serious: '#CC0000',
};

const roleLabels: Record<string, { label: string; color: string }> = {
  user: { label: 'Customer', color: colors.accent },
  ai: { label: 'AI Assistant', color: '#2E7D32' },
  system: { label: 'System', color: colors.text.tertiary },
};

export default function JobDetailScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const job: Job = route.params.job;
  const urgency = urgencyColors[job.quote.urgency] || urgencyColors.routine;
  const isCaptured = job.paymentStatus === 'captured';
  const isHeld = job.paymentStatus === 'held';

  const statusLabel: Record<string, { label: string; color: string; bg: string }> = {
    unpaid: { label: 'Unpaid', color: '#CC7A00', bg: '#FFF3E0' },
    held: { label: 'Deposit Held', color: '#1565C0', bg: '#E3F2FD' },
    captured: { label: 'Paid', color: '#2E7D32', bg: '#E8F5E9' },
    released: { label: 'Released', color: '#757575', bg: '#F5F5F5' },
    refunded: { label: 'Refunded', color: '#C62828', bg: '#FCE4EC' },
  };
  const ps = statusLabel[job.paymentStatus] || statusLabel.unpaid;

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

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
          <Text style={styles.pageTitle}>Job Detail</Text>
        </View>
        <View style={styles.jobHeader}>
          <Text style={styles.customerName}>{job.quote.customer_name}</Text>
          <Text style={styles.dateText}>{formatDate(job.createdAt)}</Text>
          <View style={styles.badgeRow}>
            <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
              <Text style={[styles.urgencyText, { color: urgency.text }]}>
                {job.quote.urgency.charAt(0).toUpperCase() + job.quote.urgency.slice(1)}
              </Text>
            </View>
            <View style={[styles.paymentBadge, { backgroundColor: ps.bg }]}>
              <Text style={[styles.paymentBadgeText, { color: ps.color }]}>
                {ps.label}
              </Text>
            </View>
            <View style={styles.sourceBadge}>
              <Ionicons
                name={job.source === 'live' ? 'videocam-outline' : 'create-outline'}
                size={12}
                color={colors.text.secondary}
              />
              <Text style={styles.sourceText}>
                {job.source === 'live' ? 'Live Session' : 'Manual'}
              </Text>
            </View>
          </View>
        </View>

        {/* Conversation */}
        {job.conversation.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Conversation</Text>
            <View style={styles.conversationCard}>
              {job.conversation.map((msg) => {
                const roleInfo = roleLabels[msg.role] || roleLabels.system;
                return (
                  <View key={msg.id} style={styles.messageRow}>
                    <Text style={[styles.roleLabel, { color: roleInfo.color }]}>
                      {roleInfo.label}
                    </Text>
                    <Text style={styles.messageText}>{msg.text}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Quote Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quote Breakdown</Text>
          <Text style={styles.jobSummary}>{job.quote.job_summary}</Text>

          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colDescription]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colHours]}>Hours</Text>
            <Text style={[styles.tableHeaderText, styles.colCost]}>Cost</Text>
          </View>
          {job.quote.line_items.map((item, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
              <Text style={[styles.tableCell, styles.colHours]}>{item.estimated_hours}h</Text>
              <Text style={[styles.tableCell, styles.colCost]}>
                {'\u00A3'}{item.estimated_cost.toLocaleString()}
              </Text>
            </View>
          ))}

          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Estimated Total</Text>
            <Text style={styles.totalRange}>
              {'\u00A3'}{job.quote.total_estimate_low.toLocaleString()} {'\u2013'} {'\u00A3'}{job.quote.total_estimate_high.toLocaleString()}
            </Text>
          </View>

          {job.quote.notes ? (
            <Text style={styles.notesText}>{job.quote.notes}</Text>
          ) : null}
        </View>

        {/* Equipment Identified */}
        {job.equipment.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Equipment Identified</Text>
            {job.equipment.map((eq) => (
              <View key={eq.id} style={styles.equipmentRow}>
                <View style={styles.equipmentInfo}>
                  <Text style={styles.equipmentName}>{eq.equipment_name}</Text>
                  {eq.description && (
                    <Text style={styles.equipmentDesc}>{eq.description}</Text>
                  )}
                </View>
                {eq.concern_level && eq.concern_level !== 'none' && (
                  <View style={[
                    styles.concernBadge,
                    { backgroundColor: eq.concern_level === 'serious' ? '#FFE5E5' : '#FFF3E0' },
                  ]}>
                    <Text style={[
                      styles.concernText,
                      { color: concernColors[eq.concern_level] },
                    ]}>
                      {eq.concern_level === 'serious' ? 'Safety Concern' : 'Minor'}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Payment */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <View style={styles.paymentCard}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>Status</Text>
              <Text style={[styles.paymentValue, { color: ps.color }]}>
                {ps.label}
              </Text>
            </View>
            {job.amountPaid != null && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>
                  {isCaptured ? 'Amount Captured' : isHeld ? 'Amount Held' : 'Amount'}
                </Text>
                <Text style={styles.paymentValue}>
                  {'\u00A3'}{job.amountPaid.toLocaleString()}
                </Text>
              </View>
            )}
            {job.completedAt && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Completed</Text>
                <Text style={styles.paymentValue}>{formatDate(job.completedAt)}</Text>
              </View>
            )}
          </View>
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
  jobHeader: {
    marginBottom: 24,
  },
  customerName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  dateText: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  urgencyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  urgencyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paymentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  paidBadge: {
    backgroundColor: '#E8F5E9',
  },
  unpaidBadge: {
    backgroundColor: '#FFF3E0',
  },
  paymentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paidText: {
    color: '#2E7D32',
  },
  unpaidText: {
    color: '#CC7A00',
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bg.grouped,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  sourceText: {
    fontSize: 12,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 12,
  },
  conversationCard: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  messageRow: {
    gap: 2,
  },
  roleLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  messageText: {
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
  },
  jobSummary: {
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
    marginBottom: 16,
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
    marginTop: 16,
    marginBottom: 12,
  },
  totalLabel: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  totalRange: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text.primary,
  },
  notesText: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  equipmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.grouped,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  equipmentInfo: {
    flex: 1,
    marginRight: 8,
  },
  equipmentName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
  },
  equipmentDesc: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  concernBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  concernText: {
    fontSize: 11,
    fontWeight: '700',
  },
  paymentCard: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentLabel: {
    fontSize: 15,
    color: colors.text.secondary,
  },
  paymentValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
  },
});
