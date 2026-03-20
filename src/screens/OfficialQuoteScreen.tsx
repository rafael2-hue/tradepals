import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  FlatList,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Job } from '../types/job';
import { Quote, LineItem, Material, PartsAllocation } from '../types/quote';
import { saveOfficialQuote } from '../lib/storage';
import { sendInvoice } from '../lib/stripe';
import { generateSupplierLinks } from '../lib/suppliers';
import { useAuth } from '../contexts/AuthContext';
import { incrementQuoteCount, getSubscriptionStatus, SubscriptionStatus } from '../lib/subscription';
import { ScreenContainer, ScreenHeader, Button, Divider } from '../components/ui';
import PartCard from '../components/ui/PartCard';
import PaywallScreen from './PaywallScreen';

type EditableLineItem = LineItem & { id: string };
type EditableMaterial = Material & { id: string };

export default function OfficialQuoteScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const job: Job = route.params?.job;
  const { user, aiTraining } = useAuth();
  const preferredSupplier = aiTraining?.preferred_supplier ?? undefined;
  const [showPaywall, setShowPaywall] = useState(false);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);

  // Seed from estimate or start fresh
  const estimate = job?.quote;
  const [customerName, setCustomerName] = useState(estimate?.customer_name ?? '');
  const [jobSummary, setJobSummary] = useState(estimate?.job_summary ?? '');
  const [notes, setNotes] = useState(estimate?.notes ?? '');
  const [lineItems, setLineItems] = useState<EditableLineItem[]>(
    (estimate?.line_items ?? []).map((li, i) => ({ ...li, id: `li-${i}` })),
  );
  const [materials, setMaterials] = useState<EditableMaterial[]>(
    (estimate?.materials ?? []).map((m, i) => ({
      ...m,
      id: `mat-${i}`,
      supplier_suggestions: m.supplier_suggestions?.length
        ? m.supplier_suggestions
        : generateSupplierLinks(m.name),
    })),
  );
  const [partsAllocation, setPartsAllocation] = useState<PartsAllocation>({});
  const [saving, setSaving] = useState(false);

  const total = useMemo(
    () => lineItems.reduce((sum, li) => sum + (li.estimated_cost || 0), 0),
    [lineItems],
  );

  const materialsCostToCustomer = useMemo(
    () =>
      materials.reduce((sum, m) => {
        const alloc = partsAllocation[m.id];
        if (alloc !== 'electrician') {
          return sum + m.estimated_cost * m.quantity;
        }
        return sum;
      }, 0),
    [materials, partsAllocation],
  );

  const grandTotal = total + materialsCostToCustomer;

  // Line item CRUD
  const updateLineItem = (id: string, field: keyof LineItem, value: string) => {
    setLineItems((prev) =>
      prev.map((li) => {
        if (li.id !== id) return li;
        if (field === 'description') return { ...li, description: value };
        const num = parseFloat(value) || 0;
        return { ...li, [field]: num };
      }),
    );
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { id: `li-${Date.now()}`, description: '', estimated_hours: 0, estimated_cost: 0 },
    ]);
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => prev.filter((li) => li.id !== id));
  };

  // Material CRUD
  const addMaterial = () => {
    setMaterials((prev) => [
      ...prev,
      {
        id: `mat-${Date.now()}`,
        name: '',
        quantity: 1,
        estimated_cost: 0,
        supplier_suggestions: [],
      },
    ]);
  };

  const updateMaterial = (id: string, field: keyof Material, value: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        if (field === 'name') {
          return {
            ...m,
            name: value,
            supplier_suggestions: value.length > 2 ? generateSupplierLinks(value) : [],
          };
        }
        const num = parseFloat(value) || 0;
        return { ...m, [field]: num };
      }),
    );
  };

  const removeMaterial = (id: string) => {
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    setPartsAllocation((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const toggleAllocation = (id: string) => {
    setPartsAllocation((prev) => ({
      ...prev,
      [id]: prev[id] === 'electrician' ? 'customer' : 'electrician',
    }));
  };

  const handleSave = async () => {
    if (!job || !user?.id) return;

    if (lineItems.length === 0) {
      Alert.alert('No Line Items', 'Add at least one task/line item to the quote.');
      return;
    }

    // Check subscription quota before saving
    const status = await getSubscriptionStatus(user.id);
    if (!status.canCreateQuote) {
      setSubStatus(status);
      setShowPaywall(true);
      return;
    }

    setSaving(true);

    // Increment quote counter
    const allowed = await incrementQuoteCount(user.id);
    if (!allowed) {
      setSaving(false);
      const refreshed = await getSubscriptionStatus(user.id);
      setSubStatus(refreshed);
      setShowPaywall(true);
      return;
    }

    const officialQuote: Quote = {
      customer_name: customerName,
      job_summary: jobSummary,
      line_items: lineItems.map(({ id, ...rest }) => rest),
      total_estimate_low: grandTotal,
      total_estimate_high: grandTotal,
      notes,
      urgency: estimate?.urgency ?? 'routine',
      timestamp: new Date().toISOString(),
      materials: materials.map(({ id, ...rest }) => rest),
      ai_description: estimate?.ai_description ?? estimate?.job_summary,
    };

    // Map allocation by material name for storage (ids are ephemeral)
    const allocationByName: PartsAllocation = {};
    materials.forEach((m) => {
      if (partsAllocation[m.id]) {
        allocationByName[m.name] = partsAllocation[m.id];
      }
    });

    const ok = await saveOfficialQuote(job.id, officialQuote, allocationByName);
    setSaving(false);

    if (ok) {
      Alert.alert(
        'Official Quote Saved',
        'Send the invoice to the customer?',
        [
          { text: 'Later', style: 'cancel', onPress: () => navigation.goBack() },
          {
            text: 'Send Invoice',
            onPress: async () => {
              try {
                await sendInvoice(
                  job.id,
                  user.id,
                  grandTotal,
                  customerName,
                  job.customerEmail,
                  job.customerPhone,
                  jobSummary,
                );
                Alert.alert('Invoice Sent', `Invoice for \u00A3${grandTotal.toLocaleString()} sent to ${customerName}.`);
              } catch (err: any) {
                Alert.alert('Invoice Error', err.message || 'Failed to send invoice.');
              }
              navigation.goBack();
            },
          },
        ],
      );
    } else {
      Alert.alert('Error', 'Failed to save the official quote. Please try again.');
    }
  };

  // Paywall overlay
  if (showPaywall && subStatus) {
    return (
      <PaywallScreen
        status={subStatus}
        onDismiss={() => {
          setShowPaywall(false);
          navigation.goBack();
        }}
        onUpgraded={() => {
          setShowPaywall(false);
          // Retry save after upgrade
          handleSave();
        }}
      />
    );
  }

  if (!job) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Official Quote" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <Text style={styles.errorText}>Job not found.</Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Official Quote" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={100}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Reference: Original Estimate */}
          <View style={styles.estimateRef}>
            <Ionicons name="document-text-outline" size={16} color={colors.text.secondary} />
            <Text style={styles.estimateRefText}>
              Original estimate: {'\u00A3'}{estimate?.total_estimate_low?.toLocaleString()} {'\u2013'} {'\u00A3'}{estimate?.total_estimate_high?.toLocaleString()}
            </Text>
          </View>

          {/* AI Description */}
          {estimate?.job_summary && (
            <View style={styles.aiCard}>
              <Text style={styles.aiLabel}>AI ASSESSMENT</Text>
              <Text style={styles.aiBody}>{estimate.job_summary}</Text>
            </View>
          )}

          {/* Customer Name */}
          <Text style={styles.fieldLabel}>Customer</Text>
          <TextInput
            style={styles.input}
            value={customerName}
            onChangeText={setCustomerName}
            placeholder="Customer name"
            placeholderTextColor={colors.text.tertiary}
          />

          {/* Job Summary */}
          <Text style={styles.fieldLabel}>Job Description</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={jobSummary}
            onChangeText={setJobSummary}
            placeholder="Describe the work after your site visit..."
            placeholderTextColor={colors.text.tertiary}
            multiline
          />

          {/* Line Items */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>TASKS & LABOUR</Text>
            <TouchableOpacity onPress={addLineItem} activeOpacity={0.7}>
              <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
            </TouchableOpacity>
          </View>

          {lineItems.map((li, i) => (
            <View key={li.id} style={styles.lineItemCard}>
              <View style={styles.lineItemHeader}>
                <Text style={styles.lineItemNum}>#{i + 1}</Text>
                <TouchableOpacity onPress={() => removeLineItem(li.id)}>
                  <Ionicons name="close-circle" size={20} color={colors.text.tertiary} />
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.lineInput}
                value={li.description}
                onChangeText={(v) => updateLineItem(li.id, 'description', v)}
                placeholder="Task description"
                placeholderTextColor={colors.text.tertiary}
              />
              <View style={styles.lineItemRow}>
                <View style={styles.lineItemField}>
                  <Text style={styles.lineItemFieldLabel}>Hours</Text>
                  <TextInput
                    style={styles.lineInputSmall}
                    value={li.estimated_hours ? li.estimated_hours.toString() : ''}
                    onChangeText={(v) => updateLineItem(li.id, 'estimated_hours', v)}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                  />
                </View>
                <View style={styles.lineItemField}>
                  <Text style={styles.lineItemFieldLabel}>Cost ({'\u00A3'})</Text>
                  <TextInput
                    style={styles.lineInputSmall}
                    value={li.estimated_cost ? li.estimated_cost.toString() : ''}
                    onChangeText={(v) => updateLineItem(li.id, 'estimated_cost', v)}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                  />
                </View>
              </View>
            </View>
          ))}

          {lineItems.length === 0 && (
            <TouchableOpacity style={styles.emptyAdd} onPress={addLineItem}>
              <Ionicons name="add-outline" size={20} color={colors.accent} />
              <Text style={styles.emptyAddText}>Add a task</Text>
            </TouchableOpacity>
          )}

          {/* Materials / Parts */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>PARTS & MATERIALS</Text>
            <TouchableOpacity onPress={addMaterial} activeOpacity={0.7}>
              <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
            </TouchableOpacity>
          </View>

          {materials.length > 0 && (
            <FlatList
              data={materials}
              keyExtractor={(m) => m.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.md }}
              renderItem={({ item }) => (
                <View>
                  <PartCard
                    material={item}
                    preferredSupplier={preferredSupplier}
                    allocationLabel={
                      partsAllocation[item.id] === 'electrician'
                        ? 'You absorb'
                        : 'Customer pays'
                    }
                    onToggleAllocation={() => toggleAllocation(item.id)}
                  />
                  <TouchableOpacity
                    style={styles.removeMatBtn}
                    onPress={() => removeMaterial(item.id)}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.status.error} />
                  </TouchableOpacity>
                </View>
              )}
            />
          )}

          {materials.length === 0 && (
            <TouchableOpacity style={styles.emptyAdd} onPress={addMaterial}>
              <Ionicons name="add-outline" size={20} color={colors.accent} />
              <Text style={styles.emptyAddText}>Add a part</Text>
            </TouchableOpacity>
          )}

          {/* Notes */}
          <Text style={styles.fieldLabel}>Notes</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Any additional notes..."
            placeholderTextColor={colors.text.tertiary}
            multiline
          />

          {/* Totals Summary */}
          <View style={styles.totalsCard}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Labour & Tasks</Text>
              <Text style={styles.totalsValue}>{'\u00A3'}{total.toLocaleString()}</Text>
            </View>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Parts (customer)</Text>
              <Text style={styles.totalsValue}>{'\u00A3'}{materialsCostToCustomer.toLocaleString()}</Text>
            </View>
            <Divider />
            <View style={styles.totalsRow}>
              <Text style={styles.grandTotalLabel}>Total</Text>
              <Text style={styles.grandTotalValue}>{'\u00A3'}{grandTotal.toLocaleString()}</Text>
            </View>
          </View>

          <View style={{ height: 160 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Floating Save & Send */}
      <View style={styles.floatingBar}>
        <Button
          title={saving ? 'Saving...' : 'Save & Send Invoice'}
          onPress={handleSave}
          disabled={saving}
          loading={saving}
          fullWidth
          iconLeft={
            !saving ? (
              <Ionicons name="send-outline" size={16} color={colors.text.inverse} />
            ) : undefined
          }
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxxl,
  },
  errorText: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xl,
  },

  // Estimate reference
  estimateRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  estimateRefText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    flex: 1,
  },

  // AI card
  aiCard: {
    backgroundColor: colors.bg.card,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    borderRadius: radii.md,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  aiLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
  },
  aiBody: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
  },

  // Form fields
  fieldLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
  },

  // Line items
  lineItemCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  lineItemNum: {
    ...typography.captionBold,
    color: colors.text.tertiary,
  },
  lineInput: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.sm,
    padding: spacing.md,
    ...typography.body,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  lineItemRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  lineItemField: {
    flex: 1,
  },
  lineItemFieldLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  lineInputSmall: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.sm,
    padding: spacing.md,
    ...typography.body,
    color: colors.text.primary,
  },

  // Empty state
  emptyAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border.light,
    borderStyle: 'dashed',
    borderRadius: radii.md,
    padding: spacing.xl,
    marginBottom: spacing.md,
  },
  emptyAddText: {
    ...typography.label,
    color: colors.accent,
  },

  // Materials
  removeMatBtn: {
    alignSelf: 'center',
    marginTop: spacing.xs,
    padding: spacing.xs,
  },

  // Totals
  totalsCard: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginTop: spacing.xl,
    gap: spacing.md,
    ...shadows.lg,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalsLabel: {
    ...typography.body,
    color: 'rgba(255,255,255,0.7)',
  },
  totalsValue: {
    ...typography.label,
    color: colors.white,
  },
  grandTotalLabel: {
    ...typography.h3,
    color: colors.white,
  },
  grandTotalValue: {
    ...typography.h2,
    color: colors.white,
  },

  // Floating bar
  floatingBar: {
    position: 'absolute',
    bottom: 108,
    left: 44,
    right: 44,
    ...shadows.md,
  },
});
