import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Job } from '../types/job';
import { Quote, LineItem, Material, PartsAllocation } from '../types/quote';
import { saveOfficialQuote, sendJobInvoice, markInvoicePaid } from '../lib/storage';
import { sendPushNotification } from '../lib/notifications';
import { supabase } from '../lib/supabase';

// SPT-68 — lazy-load Stripe (unavailable in Expo Go)
let useStripe: any = null;
try {
  useStripe = require('@stripe/stripe-react-native').useStripe;
} catch {
  console.log('[OfficialQuote] Stripe not available');
}
import { generateSupplierLinks } from '../lib/suppliers';
import { sendInvoiceViaEmail, sendInvoiceViaSMS, previewInvoicePdf } from '../lib/invoice-pdf';
import { sendInvoice } from '../lib/stripe';
import * as WebBrowser from 'expo-web-browser';
import * as Clipboard from 'expo-clipboard';
import { usePostHog } from 'posthog-react-native';
import { trackOfficialQuoteCreated, trackInvoiceSent, trackStripeCheckoutFailed } from '../lib/analytics';
import { useAuth } from '../contexts/AuthContext';
import { incrementQuoteCount, getSubscriptionStatus, SubscriptionStatus } from '../lib/subscription';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import BottomSheet from '../components/ui/BottomSheet';
import { formatGBP, formatGBPRange } from '../lib/utils';
import NumericTextInput from '../components/ui/NumericTextInput';
import VoiceDictationOverlay from '../components/ui/VoiceDictationOverlay';
import PartCard from '../components/ui/PartCard';
import PaywallScreen from './PaywallScreen';
import { useVoiceCapture } from '../hooks/useVoiceCapture';
import { useKeyboard } from '../hooks/useKeyboardVisible';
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
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const job: Job = route.params?.job;
  const { user, aiTraining, electrician } = useAuth();
  const posthog = usePostHog();
  const preferredSupplier = aiTraining?.preferred_supplier ?? undefined;
  const [showPaywall, setShowPaywall] = useState(false);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  // SPT-68 — Apple Pay tap-to-pay path
  const stripe = useStripe?.();
  const [collecting, setCollecting] = useState(false);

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
  // SPT-117 — captured signature data URL (PNG). Set when the user comes
  // back from the SignatureCaptureScreen modal. Embedded into the PDF
  // every time we generate or preview, optional everywhere.
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>(undefined);
  // SPT-164 — bottom sheet for the post-save send choice (replaces the
  // old Alert.alert). Refs hold the dispatch closures so the sheet rows
  // can fire them after the user picks.
  const [showSendSheet, setShowSendSheet] = useState(false);
  const sendActionsRef = useRef<{
    email?: () => Promise<void> | void;
    sms?: () => Promise<void> | void;
    payment?: () => Promise<void> | void;
    later?: () => void;
  }>({});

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
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();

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
      signatureDataUrl, // SPT-117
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

  // SPT-68 — extracted from handleSave so both "Send Link" and
  // "Collect Now" paths share the same validation + persist logic.
  // Returns true if the official quote is now persisted; false if a
  // gate failed (alerts / paywall already shown).
  const persistOfficialQuote = async (): Promise<boolean> => {
    if (!job || !user?.id) return false;

    if (!electrician?.stripe_charges_enabled || !electrician?.stripe_payouts_enabled) {
      Alert.alert(
        'Finish payment setup',
        'Add your bank details so customers can pay you through TradePals. This only takes a minute.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Set up', onPress: () => (navigation as any).navigate('BankDetails') },
        ],
      );
      return false;
    }

    if (lineItems.length === 0) {
      Alert.alert('No Line Items', 'Add at least one task/line item to the invoice.');
      return false;
    }

    const status = await getSubscriptionStatus(user.id);
    if (!status.canCreateQuote) {
      setSubStatus(status);
      setShowPaywall(true);
      return false;
    }

    const allowed = await incrementQuoteCount(user.id);
    if (!allowed) {
      const refreshed = await getSubscriptionStatus(user.id);
      setSubStatus(refreshed);
      setShowPaywall(true);
      return false;
    }

    const officialQuote: Quote = {
      customer_name: customerName,
      job_summary: jobSummary,
      service_category: estimate?.service_category,
      line_items: lineItems.map(({ id, ...rest }) => rest),
      total_estimate_low: grandTotal,
      total_estimate_high: grandTotal,
      notes,
      urgency: estimate?.urgency ?? 'routine',
      timestamp: new Date().toISOString(),
      materials: materials.map(({ id, ...rest }) => rest),
      ai_description: estimate?.ai_description ?? estimate?.job_summary,
    };

    const allocationByName: PartsAllocation = {};
    materials.forEach((m) => {
      if (partsAllocation[m.id]) {
        allocationByName[m.name] = partsAllocation[m.id];
      }
    });

    const ok = await saveOfficialQuote(job.id, officialQuote, allocationByName);
    if (!ok) {
      Alert.alert('Error', 'Failed to save the invoice. Please try again.');
      return false;
    }

    trackOfficialQuoteCreated(posthog);
    return true;
  };

  // SPT-68 — Apple Pay tap-to-pay path. Electrician hands the phone to
  // the customer who confirms via Face ID. On success the invoice is
  // marked paid (commission split runs through the existing webhook
  // path same as a remote Checkout payment) and we go back.
  const handleCollectNow = async () => {
    if (!job || !user?.id) return;
    if (!stripe) {
      Alert.alert('Apple Pay unavailable', 'Restart the app and try again. If this persists, use Send Payment Link instead.');
      return;
    }

    Alert.alert(
      'Collect payment now',
      `Charge ${customerName} ${formatGBP(grandTotal)} via Apple Pay on this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Collect',
          onPress: async () => {
            setCollecting(true);
            try {
              const persisted = await persistOfficialQuote();
              if (!persisted) { setCollecting(false); return; }

              const { data, error } = await supabase.functions.invoke('create-payment-intent', {
                body: {
                  amount: Math.round(grandTotal * 100),
                  currency: 'gbp',
                  job_id: job.id,
                  electrician_id: user.id,
                },
              });
              if (error || !data?.clientSecret) {
                console.error('[OfficialQuote] create-payment-intent failed:', error);
                Alert.alert('Couldn’t start payment', 'Please try again or use Send Payment Link.');
                setCollecting(false);
                return;
              }

              const { error: initError } = await stripe.initPaymentSheet({
                paymentIntentClientSecret: data.clientSecret,
                merchantDisplayName: electrician?.business_name ?? 'TradePals',
                applePay: { merchantCountryCode: 'GB' },
                style: 'alwaysDark',
              });
              if (initError) {
                Alert.alert('Couldn’t start payment', initError.message);
                setCollecting(false);
                return;
              }

              const { error: presentError } = await stripe.presentPaymentSheet();
              if (presentError) {
                if (presentError.code !== 'Canceled') {
                  Alert.alert('Payment failed', presentError.message);
                }
                setCollecting(false);
                return;
              }

              await markInvoicePaid(job.id);
              await sendJobInvoice(job.id, grandTotal);
              trackInvoiceSent(posthog, {
                amount: grandTotal,
                with_payment_link: false,
                method: 'apple_pay_in_person',
                stripe_attempts: 1,
              });
              sendPushNotification(
                user.id,
                'Payment received',
                `${customerName} paid ${formatGBP(grandTotal)} via Apple Pay.`,
                { jobId: job.id },
              );
              setCollecting(false);
              Alert.alert('Payment received', `${formatGBP(grandTotal)} collected from ${customerName}.`, [
                { text: 'Done', onPress: () => navigation.goBack() },
              ]);
            } catch (err: any) {
              console.error('[OfficialQuote] Collect Now failed:', err);
              Alert.alert('Payment failed', err?.message ?? 'Please try again.');
              setCollecting(false);
            }
          },
        },
      ],
    );
  };

  const handleSave = async () => {
    if (!job || !user?.id) return;
    setSaving(true);
    const persisted = await persistOfficialQuote();
    setSaving(false);
    if (!persisted) return;

    // Shared helper that actually dispatches the invoice: creates a Stripe
    // Checkout session (with retries), marks the job as invoiced in Supabase,
    // and opens the native email/SMS composer. Called only when the user
    // actively picks Email or SMS — "Later" skips this entirely.
    const customerMaterials = materials
      .filter((m) => partsAllocation[m.id] !== 'electrician')
      .map(({ id, ...rest }) => rest);

    const dispatchInvoice = async (method: 'email' | 'sms') => {
      // SPT-76 — create the Stripe Checkout session first so jobs.payment_url
      // is persisted regardless of whether the customer actually gets the
      // composer email/SMS. Electrician can copy/resend later from JobDetail.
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

      // SPT-76 — open the composer, then decide whether to mark invoiced
      // based on the actual result. MailComposer returns 'sent' when the
      // user tapped Send; anything else is 'cancelled' or 'failed'.
      // SMS via Linking can't detect send, so it always returns 'cancelled'
      // and we ask the user to confirm.
      let dispatchResult: 'sent' | 'cancelled' | 'failed';
      if (method === 'email') {
        dispatchResult = await sendInvoiceViaEmail({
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
          signatureDataUrl, // SPT-117
        });
      } else {
        dispatchResult = await sendInvoiceViaSMS({
          phone: job.customerPhone!,
          electricianName: electrician?.business_name ?? 'Electrician',
          customerName,
          totalAmount: grandTotal,
          jobSummary,
          paymentUrl,
        });
      }

      const markSentAndGoBack = async () => {
        await sendJobInvoice(job.id, grandTotal);
        trackInvoiceSent(posthog, {
          amount: grandTotal,
          with_payment_link: !!paymentUrl,
          method,
          stripe_attempts: stripeAttempts,
        });
        navigation.goBack();
      };

      if (dispatchResult === 'sent') {
        await markSentAndGoBack();
        return;
      }

      if (dispatchResult === 'failed') {
        Alert.alert(
          'Couldn’t open your ' + (method === 'email' ? 'mail' : 'messages') + ' app',
          'The invoice has been saved as a draft. You can resend it from the job detail page when you’re ready.',
        );
        navigation.goBack();
        return;
      }

      // 'cancelled' — user either dismissed the composer, used the mailto/sms
      // fallback (which we can't observe), or tapped Save Draft. Ask them
      // directly rather than silently marking the customer as chased.
      Alert.alert(
        'Did you send the invoice?',
        `If you tapped Send in ${method === 'email' ? 'Mail' : 'Messages'}, confirm here so we can mark this job as invoiced.`,
        [
          {
            text: 'Not yet',
            style: 'cancel',
            onPress: () => {
              // Keep the job as draft. Payment URL is already persisted, so
              // they can resend later from JobDetail without regenerating.
              navigation.goBack();
            },
          },
          {
            text: 'Yes, sent',
            onPress: async () => {
              await markSentAndGoBack();
            },
          },
        ],
      );
    };

    const openPaymentPage = async () => {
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
        await Clipboard.setStringAsync(result.paymentUrl);
        Alert.alert(
          'Payment link copied',
          `The payment page is opening now. The link has also been copied to your clipboard — paste it to ${customerName} in a text, WhatsApp, or email so they can pay.`,
          [
            {
              text: 'Open',
              onPress: async () => {
                // SPT-102 — await the browser closing, then ask whether the
                // invoice was actually shared with the customer. Don't flip
                // to invoiced until the electrician confirms. payment_url
                // is already persisted regardless.
                // SPT-158 — open the live Stripe Checkout URL directly
                // rather than the wrapper so the in-session preview lands
                // on Stripe, not the tradepals.co/pay/<id> redirect page.
                await WebBrowser.openBrowserAsync(result.stripeCheckoutUrl);
                Alert.alert(
                  'Did you send the invoice?',
                  `If you shared the payment link with ${customerName}, confirm here so we can mark this job as invoiced.`,
                  [
                    {
                      text: 'Not yet',
                      style: 'cancel',
                      onPress: () => navigation.goBack(),
                    },
                    {
                      text: 'Yes, sent',
                      onPress: async () => {
                        await sendJobInvoice(job.id, grandTotal);
                        trackInvoiceSent(posthog, {
                          amount: grandTotal,
                          with_payment_link: true,
                          method: 'link',
                          stripe_attempts: result.attempts,
                        });
                        navigation.goBack();
                      },
                    },
                  ],
                );
              },
            },
          ],
        );
      } catch (err: any) {
        console.error('[InvoiceBuilder] openPaymentPage failed:', err?.message || err);
        Alert.alert('Couldn\u2019t open payment page', err?.message ?? 'Please try again.');
      }
    };

    // SPT-164 — replace the old Alert.alert with a bottom sheet. Stash
    // the dispatch closures in a ref so the sheet rows can fire them.
    sendActionsRef.current = {
      email: job.customerEmail ? () => dispatchInvoice('email') : undefined,
      sms: job.customerPhone ? () => dispatchInvoice('sms') : undefined,
      payment: () => openPaymentPage(),
      later: () => navigation.goBack(),
    };
    setShowSendSheet(true);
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
              color={voiceMode ? colors.accent : colors.text.secondary}
            />
          </TouchableOpacity>
        }
      />

      {voiceMode && (
        <VoiceDictationOverlay
          voice={voice}
          topOffset={52}
          hint={voice.isProcessing ? 'AI is parsing your invoice' : undefined}
        />
      )}

      {/* SPT-56 — replaced KeyboardAvoidingView with manual keyboard-height
          handling on the bottom bar. KAV's behaviour was unreliable on
          iPhone / iOS 26; the ScrollView's automaticallyAdjustKeyboardInsets
          still handles field-focus scrolling. */}
      <View style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          {/* Estimate reference — subtle inline, Min/Max framing (SPT-60) */}
          <Text style={styles.estimateRefText}>
            Original estimate: {formatGBPRange(estimate?.total_estimate_low ?? 0, estimate?.total_estimate_high ?? 0)}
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
                  <NumericTextInput
                    style={styles.formInput}
                    value={li.estimated_hours}
                    onChangeValue={(n) => updateLineItem(li.id, 'estimated_hours', String(n))}
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                  />
                </View>
                <View style={styles.lineFieldDivider} />
                <View style={styles.lineItemField}>
                  <Text style={styles.lineItemFieldLabel}>{'\u00A3'} Cost</Text>
                  <NumericTextInput
                    style={styles.formInput}
                    value={li.estimated_cost}
                    onChangeValue={(n) => updateLineItem(li.id, 'estimated_cost', String(n))}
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

          {materials.map((m) => (
            <PartCard
              key={m.id}
              material={m}
              preferredSupplier={preferredSupplier}
              allocation={partsAllocation[m.id] === 'electrician' ? 'electrician' : 'customer'}
              onUpdate={(field, value) => updateMaterial(m.id, field, value)}
              onRemove={() => removeMaterial(m.id)}
              onToggleAllocation={() => toggleAllocation(m.id)}
            />
          ))}

          <TouchableOpacity style={styles.addBtn} onPress={addMaterial} activeOpacity={0.7}>
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text style={styles.addBtnText}>
              {materials.length === 0 ? 'Add a part' : 'Add another part'}
            </Text>
          </TouchableOpacity>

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

          {/* SPT-117 — signature capture */}
          <TouchableOpacity
            style={styles.signatureCard}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('SignatureCapture', {
              initialSignature: signatureDataUrl,
              onCapture: (sig: string) => setSignatureDataUrl(sig),
            })}
          >
            {signatureDataUrl ? (
              <View style={styles.signatureRowCompleted}>
                <View style={styles.signatureBadge}>
                  <Ionicons name="checkmark" size={16} color={colors.white} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.signatureTitle}>Signature added</Text>
                  <Text style={styles.signatureSubtitle}>Tap to update or clear</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
              </View>
            ) : (
              <View style={styles.signatureRow}>
                <View style={styles.signatureIconCircle}>
                  <Ionicons name="create-outline" size={18} color={colors.text.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.signatureTitle}>Sign before sending</Text>
                  <Text style={styles.signatureSubtitle}>Adds your signature to the invoice PDF</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
              </View>
            )}
          </TouchableOpacity>

          {/* Totals */}
          <View style={styles.totalsCard}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Labour & Tasks</Text>
              <Text style={styles.totalsValue}>{formatGBP(total)}</Text>
            </View>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Parts (customer)</Text>
              <Text style={styles.totalsValue}>{formatGBP(materialsCostToCustomer)}</Text>
            </View>
            <View style={styles.totalsDivider} />
            <View style={styles.totalsRow}>
              <Text style={styles.grandTotalLabel}>Total</Text>
              <Text style={styles.grandTotalValue}>{formatGBP(grandTotal)}</Text>
            </View>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>

        {/* Bottom bar — SPT-56: KAV padding behaviour was unreliable on
            iPhone / iOS 26 (buttons ended up behind the keyboard). Using
            an explicit dynamic paddingBottom tied to the keyboard height
            instead so the bar always sits flush on top of the keyboard. */}
        <View
          style={[
            styles.bottomBar,
            keyboardUp && { paddingBottom: keyboardHeight + spacing.sm },
          ]}
        >
        <TouchableOpacity
          style={styles.bottomBtnPreview}
          onPress={handlePreview}
          disabled={previewing}
          activeOpacity={0.7}
        >
          <Ionicons name="eye-outline" size={18} color={colors.text.secondary} />
          <Text style={styles.bottomBtnOutlineText}>{previewing ? 'Loading...' : 'Preview'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bottomBtnOutline}
          onPress={handleSave}
          disabled={saving || collecting}
          activeOpacity={0.7}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.text.primary} />
          ) : (
            <Text style={styles.bottomBtnOutlineText}>Send Link</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bottomBtnPrimary}
          onPress={handleCollectNow}
          disabled={collecting || saving}
          activeOpacity={0.7}
        >
          {collecting ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Ionicons name="logo-apple" size={16} color={colors.white} />
              <Text style={styles.bottomBtnPrimaryText}>Pay Now</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      </View>
      <BottomSheet
        visible={showSendSheet}
        onDismiss={() => {
          setShowSendSheet(false);
          sendActionsRef.current.later?.();
        }}
        title="Invoice saved"
      >
        <View style={styles.sendSummary}>
          <Text style={styles.sendSummaryName}>{customerName || 'Customer'}</Text>
          <Text style={styles.sendSummaryTotal}>{formatGBP(grandTotal)}</Text>
        </View>
        {sendActionsRef.current.email ? (
          <TouchableOpacity
            style={styles.sendRow}
            activeOpacity={0.7}
            onPress={() => {
              setShowSendSheet(false);
              sendActionsRef.current.email?.();
            }}
          >
            <View style={styles.sendRowIcon}>
              <Ionicons name="mail-outline" size={20} color={colors.text.primary} />
            </View>
            <View style={styles.sendRowText}>
              <Text style={styles.sendRowTitle}>Send via Email</Text>
              <Text style={styles.sendRowSub}>{job?.customerEmail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        {sendActionsRef.current.sms ? (
          <TouchableOpacity
            style={styles.sendRow}
            activeOpacity={0.7}
            onPress={() => {
              setShowSendSheet(false);
              sendActionsRef.current.sms?.();
            }}
          >
            <View style={styles.sendRowIcon}>
              <Ionicons name="chatbubble-outline" size={20} color={colors.text.primary} />
            </View>
            <View style={styles.sendRowText}>
              <Text style={styles.sendRowTitle}>Send via SMS</Text>
              <Text style={styles.sendRowSub}>{job?.customerPhone}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.sendRow}
          activeOpacity={0.7}
          onPress={() => {
            setShowSendSheet(false);
            sendActionsRef.current.payment?.();
          }}
        >
          <View style={styles.sendRowIcon}>
            <Ionicons name="card-outline" size={20} color={colors.text.primary} />
          </View>
          <View style={styles.sendRowText}>
            <Text style={styles.sendRowTitle}>Open payment page</Text>
            <Text style={styles.sendRowSub}>Take payment in-app or copy the link</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.sendRow, styles.sendRowMuted]}
          activeOpacity={0.7}
          onPress={() => {
            setShowSendSheet(false);
            sendActionsRef.current.later?.();
          }}
        >
          <View style={styles.sendRowIcon}>
            <Ionicons name="time-outline" size={20} color={colors.text.secondary} />
          </View>
          <View style={styles.sendRowText}>
            <Text style={[styles.sendRowTitle, { color: colors.text.secondary }]}>Save as draft</Text>
            <Text style={styles.sendRowSub}>Send later from the job</Text>
          </View>
        </TouchableOpacity>
      </BottomSheet>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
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

  // SPT-117 — signature capture entry row
  signatureCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  signatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  signatureRowCompleted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  signatureIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signatureBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signatureTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  signatureSubtitle: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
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
    fontFamily: 'Inter_500Medium',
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
    fontFamily: 'Inter_500Medium',
    color: colors.text.primary,
  },

  // Voice mode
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
  // SPT-56 — home-indicator padding collapses when keyboard is up.
  bottomBarKeyboard: {
    paddingBottom: spacing.sm,
  },
  bottomBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  // SPT-68 — Preview kept as a small icon-led tile next to Send Link / Pay Now.
  bottomBtnPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md,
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
    backgroundColor: colors.payment,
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
  // SPT-164 — Save & Send bottom sheet
  sendSummary: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.bg.screen,
    marginBottom: spacing.md,
  },
  sendSummaryName: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.sm,
  },
  sendSummaryTotal: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  sendRowMuted: {
    opacity: 0.85,
  },
  sendRowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg.screen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  sendRowText: {
    flex: 1,
  },
  sendRowTitle: {
    ...typography.body,
    color: colors.text.primary,
  },
  sendRowSub: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
});
