import React, { useState, useMemo, useCallback } from 'react';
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
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Job } from '../types/job';
import { Quote, LineItem, Material, PartsAllocation } from '../types/quote';
import { saveOfficialQuote, sendJobInvoice } from '../lib/storage';
import { generateSupplierLinks } from '../lib/suppliers';
import { sendInvoiceViaEmail, sendInvoiceViaSMS, previewInvoicePdf } from '../lib/invoice-pdf';
import { sendInvoice } from '../lib/stripe';
import { usePostHog } from 'posthog-react-native';
import { trackOfficialQuoteCreated, trackInvoiceSent, trackStripeCheckoutFailed } from '../lib/analytics';
import { useAuth } from '../contexts/AuthContext';
import { incrementQuoteCount, getSubscriptionStatus, SubscriptionStatus } from '../lib/subscription';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import LiveWaveform from '../components/ui/LiveWaveform';
import PartCard from '../components/ui/PartCard';
import PaywallScreen from './PaywallScreen';
import { useVoiceCapture } from '../hooks/useVoiceCapture';
import { parseVoiceToQuote } from '../lib/voice-quote-parser';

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
  const { user, aiTraining, electrician } = useAuth();
  const posthog = usePostHog();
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
  const [previewing, setPreviewing] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);

  const handleVoiceProcess = useCallback(async (transcript: string) => {
    const parsed = await parseVoiceToQuote(transcript);
    if (parsed.jobSummary) setJobSummary(parsed.jobSummary);
    if (parsed.customerName) setCustomerName(parsed.customerName);
    if (parsed.lineItems.length > 0) {
      setLineItems(parsed.lineItems.map((li, i) => ({
        id: `li-${Date.now()}-${i}`,
        description: li.description,
        estimated_hours: li.estimated_hours,
        estimated_cost: li.estimated_cost,
      })));
    }
    if (parsed.materials.length > 0) {
      setMaterials(parsed.materials.map((m, i) => ({
        id: `mat-${Date.now()}-${i}`,
        name: m.name,
        quantity: m.quantity,
        estimated_cost: m.estimated_cost,
        supplier_suggestions: generateSupplierLinks(m.name),
      })));
    }
    if (parsed.notes) setNotes(parsed.notes);
    setVoiceMode(false);
    return parsed;
  }, []);

  const voice = useVoiceCapture({ onProcess: handleVoiceProcess });

  const handlePreview = async () => {
    if (lineItems.length === 0) {
      Alert.alert('No Line Items', 'Add at least one task to preview the invoice.');
      return;
    }
    setPreviewing(true);
    await previewInvoicePdf({
      electricianName: electrician?.business_name ?? 'Electrician',
      electricianPhone: electrician?.phone ?? undefined,
      electricianEmail: user?.email ?? undefined,
      customerName: customerName || 'Customer',
      customerAddress: job?.quote?.customer_address ?? undefined,
      jobSummary: jobSummary || 'Electrical work',
      lineItems: lineItems.map(({ id, ...rest }) => rest),
      materials: materials
        .filter((m) => partsAllocation[m.id] !== 'electrician')
        .map(({ id, ...rest }) => rest),
      totalAmount: total + materials
        .filter((m) => partsAllocation[m.id] !== 'electrician')
        .reduce((sum, m) => sum + m.estimated_cost * m.quantity, 0),
      invoiceDate: new Date().toISOString(),
      jobId: job?.id ?? 'preview',
      notes: notes || undefined,
    });
    setPreviewing(false);
  };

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
      Alert.alert('No Line Items', 'Add at least one task/line item to the invoice.');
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

    if (!ok) {
      setSaving(false);
      Alert.alert('Error', 'Failed to save the invoice. Please try again.');
      return;
    }

    trackOfficialQuoteCreated(posthog);

    // Try to create a Stripe Checkout session so the customer gets an online
    // pay button. If this fails (edge function down, offline, etc.) we still
    // proceed — customer can pay by bank transfer / card in person. The
    // sendInvoice helper retries up to 3 times with backoff before giving up.
    let paymentUrl: string | undefined;
    let stripeAttempts = 0;
    try {
      const result = await sendInvoice(
        job.id,
        user.id,
        grandTotal,
        customerName,
        job.customerEmail,
        job.customerPhone,
        jobSummary,
      );
      paymentUrl = result.paymentUrl;
      stripeAttempts = result.attempts;
    } catch (err: any) {
      console.error('[InvoiceBuilder] Stripe Checkout failed after retries:', err?.message || err);
      trackStripeCheckoutFailed(posthog, {
        attempts: 3,
        error: err?.message || 'unknown',
        amount: grandTotal,
      });
    }

    // Mark the job as invoiced in the database (sendJobInvoice updates
    // payment_status, invoice_amount, invoice_sent_at, invoice_status).
    await sendJobInvoice(job.id, grandTotal);

    setSaving(false);

    const customerMaterials = materials
      .filter((m) => partsAllocation[m.id] !== 'electrician')
      .map(({ id, ...rest }) => rest);

    const buttons: any[] = [];

    if (job.customerEmail) {
      buttons.push({
        text: 'Send via Email',
        onPress: async () => {
          await sendInvoiceViaEmail({
            recipientEmail: job.customerEmail!,
            electricianName: electrician?.business_name ?? 'Electrician',
            electricianPhone: electrician?.phone ?? undefined,
            electricianEmail: user?.email ?? undefined,
            customerName,
            customerAddress: job.quote?.customer_address ?? undefined,
            jobSummary,
            lineItems: lineItems.map(({ id, ...rest }) => rest),
            materials: customerMaterials,
            totalAmount: grandTotal,
            jobId: job.id,
            notes: notes || undefined,
            paymentUrl,
          });
          trackInvoiceSent(posthog, {
            amount: grandTotal,
            with_payment_link: !!paymentUrl,
            method: 'email',
            stripe_attempts: stripeAttempts,
          });
          navigation.goBack();
        },
      });
    }

    if (job.customerPhone) {
      buttons.push({
        text: 'Send via SMS',
        onPress: () => {
          sendInvoiceViaSMS({
            phone: job.customerPhone!,
            electricianName: electrician?.business_name ?? 'Electrician',
            customerName,
            totalAmount: grandTotal,
            jobSummary,
            paymentUrl,
          });
          trackInvoiceSent(posthog, {
            amount: grandTotal,
            with_payment_link: !!paymentUrl,
            method: 'sms',
            stripe_attempts: stripeAttempts,
          });
          navigation.goBack();
        },
      });
    }

    buttons.push({ text: 'Later', style: 'cancel' as const, onPress: () => navigation.goBack() });

    // Clear, distinct UX depending on whether the Stripe link is available.
    const alertTitle = paymentUrl ? 'Invoice Ready' : 'Invoice Ready — No Online Pay Link';
    const message = paymentUrl
      ? `\u00A3${grandTotal.toLocaleString()} invoice ready with a secure payment link.\nHow would you like to send it to ${customerName}?`
      : `\u26A0 Heads up — we couldn't create an online payment link for this invoice right now.\n\nThe invoice will still send, but ${customerName} will need to pay you directly (bank transfer, card reader, cash, etc.) — and no platform commission will be collected on this one.\n\nHow would you like to send it?`;

    Alert.alert(alertTitle, message, buttons);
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
        <ScreenHeader title="Invoice" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <Text style={styles.errorText}>Job not found.</Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title="Invoice"
        onBack={() => {
          if (voiceMode) { voice.cancel(); setVoiceMode(false); }
          else navigation.goBack();
        }}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              if (voiceMode) { voice.cancel(); setVoiceMode(false); }
              else setVoiceMode(true);
            }}
            style={{ padding: spacing.xs }}
          >
            <Ionicons
              name={voiceMode ? 'create-outline' : 'mic-outline'}
              size={22}
              color={colors.accent}
            />
          </TouchableOpacity>
        }
      />

      {/* Voice Mode Overlay */}
      {voiceMode && (
        <View style={styles.voiceOverlay}>
          <View style={styles.voiceContent}>
            <Text style={styles.voiceTitle}>
              {voice.isProcessing ? 'Processing...' : voice.isRecording ? 'Listening...' : 'Tap to start dictating'}
            </Text>
            <Text style={styles.voiceHint}>
              {voice.isRecording
                ? 'Describe the job, tasks, costs, and materials'
                : voice.isProcessing
                  ? 'AI is parsing your invoice'
                  : 'Press the mic button below to dictate your invoice'}
            </Text>

            {voice.isRecording && (
              <LiveWaveform amplitude={voice.amplitude} isActive={voice.isRecording} />
            )}

            {voice.isProcessing && (
              <ActivityIndicator size="large" color={colors.accent} style={{ marginVertical: spacing.xl }} />
            )}

            {(voice.transcript || voice.partialTranscript) && (
              <View style={styles.voiceTranscriptCard}>
                <Text style={styles.voiceTranscriptText}>
                  {voice.transcript}
                  {voice.partialTranscript ? ` ${voice.partialTranscript}` : ''}
                </Text>
              </View>
            )}

            {voice.error && (
              <Text style={styles.voiceError}>{voice.error}</Text>
            )}

            {voice.isRecording && (
              <Text style={styles.voiceDuration}>
                {Math.floor(voice.duration / 60).toString().padStart(2, '0')}:{(voice.duration % 60).toString().padStart(2, '0')}
              </Text>
            )}
          </View>

          <View style={styles.voiceActions}>
            {!voice.isRecording && !voice.isProcessing && (
              <TouchableOpacity style={styles.voiceMicButton} onPress={voice.startRecording} activeOpacity={0.7}>
                <Ionicons name="mic" size={32} color={colors.white} />
              </TouchableOpacity>
            )}
            {voice.isRecording && (
              <TouchableOpacity style={styles.voiceDoneButton} onPress={voice.finish} activeOpacity={0.7}>
                <Ionicons name="checkmark" size={24} color={colors.white} />
                <Text style={styles.voiceDoneText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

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
          {/* Estimate reference — subtle inline */}
          <Text style={styles.estimateRefText}>
            Original estimate: {'\u00A3'}{estimate?.total_estimate_low?.toLocaleString()} {'\u2013'} {'\u00A3'}{estimate?.total_estimate_high?.toLocaleString()}
          </Text>

          {/* Customer + Job Description — grouped form card */}
          <View style={styles.formCard}>
            <TextInput
              style={styles.formInput}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Customer name"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
            />
            <View style={styles.formDivider} />
            <TextInput
              style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
              value={jobSummary}
              onChangeText={setJobSummary}
              placeholder="Job description"
              placeholderTextColor={colors.text.tertiary}
              multiline
            />
          </View>

          {/* Tasks & Labour */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Tasks & Labour</Text>
            <TouchableOpacity onPress={addLineItem} activeOpacity={0.7}>
              <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
            </TouchableOpacity>
          </View>

          {lineItems.map((li, i) => (
            <View key={li.id} style={styles.formCard}>
              <View style={styles.lineItemHeader}>
                <TextInput
                  style={[styles.formInput, { flex: 1 }]}
                  value={li.description}
                  onChangeText={(v) => updateLineItem(li.id, 'description', v)}
                  placeholder="Task description"
                  placeholderTextColor={colors.text.tertiary}
                />
                <TouchableOpacity onPress={() => removeLineItem(li.id)} style={{ padding: spacing.md }}>
                  <Ionicons name="close" size={18} color={colors.text.tertiary} />
                </TouchableOpacity>
              </View>
              <View style={styles.formDivider} />
              <View style={styles.lineItemRow}>
                <View style={styles.lineItemField}>
                  <Text style={styles.lineItemFieldLabel}>Hours</Text>
                  <TextInput
                    style={styles.formInput}
                    value={li.estimated_hours ? li.estimated_hours.toString() : ''}
                    onChangeText={(v) => updateLineItem(li.id, 'estimated_hours', v)}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                  />
                </View>
                <View style={styles.lineFieldDivider} />
                <View style={styles.lineItemField}>
                  <Text style={styles.lineItemFieldLabel}>{'\u00A3'} Cost</Text>
                  <TextInput
                    style={styles.formInput}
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
            <TouchableOpacity style={styles.addBtn} onPress={addLineItem} activeOpacity={0.7}>
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.addBtnText}>Add a task</Text>
            </TouchableOpacity>
          )}

          {/* Parts & Materials */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Parts & Materials</Text>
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
            <TouchableOpacity style={styles.addBtn} onPress={addMaterial} activeOpacity={0.7}>
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.addBtnText}>Add a part</Text>
            </TouchableOpacity>
          )}

          {/* Notes */}
          <View style={styles.formCard}>
            <TextInput
              style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes (optional)"
              placeholderTextColor={colors.text.tertiary}
              multiline
            />
          </View>

          {/* Totals */}
          <View style={styles.totalsCard}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Labour & Tasks</Text>
              <Text style={styles.totalsValue}>{'\u00A3'}{total.toLocaleString()}</Text>
            </View>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Parts (customer)</Text>
              <Text style={styles.totalsValue}>{'\u00A3'}{materialsCostToCustomer.toLocaleString()}</Text>
            </View>
            <View style={styles.totalsDivider} />
            <View style={styles.totalsRow}>
              <Text style={styles.grandTotalLabel}>Total</Text>
              <Text style={styles.grandTotalValue}>{'\u00A3'}{grandTotal.toLocaleString()}</Text>
            </View>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.bottomBtnOutline}
          onPress={handlePreview}
          disabled={previewing}
          activeOpacity={0.7}
        >
          <Ionicons name="eye-outline" size={18} color={colors.text.secondary} />
          <Text style={styles.bottomBtnOutlineText}>{previewing ? 'Loading...' : 'Preview'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bottomBtnPrimary}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.7}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Text style={styles.bottomBtnPrimaryText}>Save & Send</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.white} />
            </>
          )}
        </TouchableOpacity>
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
  estimateRefText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },

  // Form card (grouped inputs)
  formCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  formInput: {
    ...typography.body,
    color: colors.text.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  formDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.lg,
  },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.text.primary,
  },

  // Line items
  lineItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lineItemRow: {
    flexDirection: 'row',
  },
  lineItemField: {
    flex: 1,
  },
  lineItemFieldLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  lineFieldDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },

  // Add button
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  addBtnText: {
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
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  totalsLabel: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  totalsValue: {
    ...typography.bodySm,
    color: colors.text.primary,
  },
  totalsDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },
  grandTotalLabel: {
    ...typography.label,
    color: colors.text.primary,
  },
  grandTotalValue: {
    fontSize: 24,
    fontFamily: typography.display.fontFamily,
    color: colors.text.primary,
  },

  // Voice mode
  voiceOverlay: {
    ...StyleSheet.absoluteFillObject,
    top: 52,
    backgroundColor: colors.bg.screen,
    zIndex: 10,
    justifyContent: 'space-between',
    paddingBottom: 140,
  },
  voiceContent: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxxl,
    alignItems: 'center',
  },
  voiceTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  voiceHint: {
    ...typography.bodySm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 20,
  },
  voiceTranscriptCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginTop: spacing.xl,
    width: '100%',
    maxHeight: 200,
    ...shadows.sm,
  },
  voiceTranscriptText: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 24,
  },
  voiceError: {
    ...typography.bodySm,
    color: colors.status.error,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  voiceDuration: {
    ...typography.h3,
    color: colors.text.tertiary,
    marginTop: spacing.lg,
  },
  voiceActions: {
    alignItems: 'center',
    paddingBottom: spacing.xl,
  },
  voiceMicButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.lg,
  },
  voiceDoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.status.success,
    paddingHorizontal: spacing.xxxl,
    paddingVertical: spacing.lg,
    borderRadius: radii.pill,
    ...shadows.md,
  },
  voiceDoneText: {
    ...typography.label,
    color: colors.white,
  },

  // Bottom bar
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 34,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    backgroundColor: colors.bg.screen,
  },
  bottomBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  bottomBtnOutlineText: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  bottomBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md + 2,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
    ...shadows.sm,
  },
  bottomBtnPrimaryText: {
    ...typography.label,
    color: colors.white,
  },
  previewBtnText: {
    ...typography.captionBold,
    color: colors.accent,
    fontSize: 11,
  },
});
