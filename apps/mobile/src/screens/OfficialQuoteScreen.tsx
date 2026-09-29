import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { Job } from '../types/job';
import { Quote, LineItem, Material, PartsAllocation } from '../types/quote';
import { saveOfficialQuote, sendJobInvoice, markInvoicePaid, deleteJob } from '../lib/storage';
import { saveDraft, loadDraft, clearDraft } from '../lib/quote-drafts';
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
import { sendInvoiceViaSMS, buildInvoicePreviewHtml } from '../lib/invoice-pdf';
import { presentEmailClientPickerAndSend } from '../lib/email-clients';
import { sendInvoice } from '../lib/stripe';
import { usePostHog } from 'posthog-react-native';
import { trackOfficialQuoteCreated, trackInvoiceSent, trackStripeCheckoutFailed } from '../lib/analytics';
import { useAuth } from '../contexts/AuthContext';
import { incrementQuoteCount, getSubscriptionStatus, SubscriptionStatus } from '../lib/subscription';
import { ScreenContainer, ScreenHeader, Button, AddressAutocomplete, TabFilter } from '../components/ui';

// SPT-234 - Lazy-require WebView so the rest of the app still boots if
// the running build doesn't have react-native-webview linked (same
// pattern as SignatureCaptureScreen / SPT-117). Falls back to a
// "Rebuild required" message in Review mode when missing.
let WebView: any = null;
let webViewLoadError: string | null = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e: any) {
  webViewLoadError = e?.message || 'react-native-webview not in this build';
  console.log('[OfficialQuote] WebView not available -', webViewLoadError);
}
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
  const insets = useSafeAreaInsets();
  const job: Job = route.params?.job;

  // SPT-218 — pill auto-hides on any non-root screen now (FloatingTabBar
  // derives visibility from nav state). The old per-screen
  // tabBarVisibility.set(true) override is gone.

  const { user, aiTraining, electrician } = useAuth();
  const posthog = usePostHog();
  const preferredSupplier = aiTraining?.preferred_supplier ?? undefined;
  const [showPaywall, setShowPaywall] = useState(false);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  // SPT-68 — Apple Pay tap-to-pay path
  const stripe = useStripe?.();
  const [collecting, setCollecting] = useState(false);

  // SPT-176 — when re-entering an invoice that's already been built
  // (officialQuote populated), seed from officialQuote so the user
  // sees their previously entered values, not the original AI
  // estimate. The estimate-only seeding is the right default ONLY for
  // first-time invoice creation.
  const estimate = job?.quote;
  const seed = job?.officialQuote ?? job?.quote;
  const [customerName, setCustomerName] = useState(seed?.customer_name ?? '');
  // SPT-175/176 follow-up — address is now editable from the invoice
  // sheet so the lead detail page (hero card + Apple Maps thumbnail)
  // updates as the electrician fills in the invoice.
  const [customerAddress, setCustomerAddress] = useState(
    seed?.customer_address ?? job?.quote?.customer_address ?? '',
  );
  const [customerLat, setCustomerLat] = useState<number | undefined>(
    job?.customerLat ?? undefined,
  );
  const [customerLng, setCustomerLng] = useState<number | undefined>(
    job?.customerLng ?? undefined,
  );
  const [customerAddressVerified, setCustomerAddressVerified] = useState<boolean>(
    job?.customerAddressVerified ?? false,
  );
  // SPT-227 — customer email + phone now live inside the invoice
  // sheet, eliminating the standalone EditCustomer screen. Seed from
  // jobs.customer_email / customer_phone (top-level columns) or fall
  // back to the embedded values on the quote object.
  const [customerEmail, setCustomerEmail] = useState<string>(
    (job as any)?.customerEmail ?? (seed as any)?.customer_email ?? '',
  );
  const [customerPhone, setCustomerPhone] = useState<string>(
    (job as any)?.customerPhone ?? (seed as any)?.customer_phone ?? '',
  );
  const [jobSummary, setJobSummary] = useState(seed?.job_summary ?? '');
  const [notes, setNotes] = useState(seed?.notes ?? '');
  const [lineItems, setLineItems] = useState<EditableLineItem[]>(
    (seed?.line_items ?? []).map((li, i) => ({ ...li, id: `li-${i}` })),
  );
  const [materials, setMaterials] = useState<EditableMaterial[]>(
    (seed?.materials ?? []).map((m, i) => ({
      ...m,
      id: `mat-${i}`,
      supplier_suggestions: m.supplier_suggestions?.length
        ? m.supplier_suggestions
        : generateSupplierLinks(m.name),
    })),
  );
  const [partsAllocation, setPartsAllocation] = useState<PartsAllocation>({});
  const [saving, setSaving] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  // SPT-296 — invoice lock parity with cert side (SPT-291). A sent / paid
  // invoice opens in read-only mode; tapping "Edit again" in the bottom
  // bar flips forceEdit and re-enables every input. forceEdit can also
  // be passed via route params (matches cert's NewCertificate forceEdit
  // path) for callers that want to skip straight into edit mode.
  const [forceEdit, setForceEdit] = useState<boolean>(
    (route?.params as any)?.forceEdit === true,
  );
  const isLocked =
    !forceEdit &&
    (job?.invoiceStatus === 'sent' || job?.invoiceStatus === 'paid');
  // SPT-234 - 'edit' shows the form; 'review' renders the live invoice
  // HTML in a pinch-zoom WebView. State is preserved when toggling
  // because all form values live in their own useState above.
  const [mode, setMode] = useState<'edit' | 'review'>('edit');

  // SPT-175 — auto-save in-flight form state to AsyncStorage so the
  // user doesn't lose work if they cancel mid-flow, background the
  // app, or get a phone call. Drafts expire after 7 days. We only
  // restore drafts for jobs that haven't been sent or paid yet —
  // editing a sent invoice is a different flow (SPT-176).
  const [draftRestored, setDraftRestored] = useState(false);

  // SPT-226 — when the user opens "+ New Invoice" from the FAB, a
  // blank draft job is persisted up-front (FloatingTabBar.handleCreate)
  // so saveOfficialQuote / sendInvoice UPDATEs land on a real row.
  // Downside: open + dismiss without typing leaves a £0 "Manual"
  // ghost in JobsList. Fix: on unmount, if nothing was typed AND the
  // job has never been invoiced/paid, delete the row. We read the
  // latest state through a ref so the cleanup sees current values,
  // not the closure values from the first render.
  const latestStateRef = useRef({
    customerName, customerAddress, jobSummary, notes, lineItems,
    materials,
  });
  latestStateRef.current = {
    customerName, customerAddress, jobSummary, notes, lineItems,
    materials,
  };
  useEffect(() => {
    return () => {
      if (!job?.id) return;
      // Never delete a job that's already been invoiced or paid —
      // even if the user clears every field, the row's revenue + audit
      // trail must survive.
      if (job.invoiceStatus === 'sent' || job.invoiceStatus === 'paid') return;
      const s = latestStateRef.current;
      const hasContent =
        s.customerName.trim() !== '' ||
        s.customerAddress.trim() !== '' ||
        s.jobSummary.trim() !== '' ||
        s.notes.trim() !== '' ||
        s.lineItems.length > 0 ||
        s.materials.length > 0;
      if (!hasContent) {
        deleteJob(job.id, user?.id).catch(() => {});
      }
    };
    // Run cleanup only on unmount, not on every state change. The ref
    // above keeps the latest state visible to the cleanup function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!job?.id) return;
    if (job.invoiceStatus === 'sent' || job.invoiceStatus === 'paid') {
      setDraftRestored(true);
      return;
    }
    let cancelled = false;
    loadDraft(job.id).then((draft) => {
      if (cancelled) return;
      if (draft) {
        setCustomerName(draft.customerName);
        // SPT-247 — restore contact details from the local draft so a
        // remount within the server-persist debounce window doesn't
        // resurface stale empty values.
        if (draft.customerAddress !== undefined) setCustomerAddress(draft.customerAddress);
        if (draft.customerEmail !== undefined) setCustomerEmail(draft.customerEmail);
        if (draft.customerPhone !== undefined) setCustomerPhone(draft.customerPhone);
        if (draft.customerAddressVerified !== undefined) setCustomerAddressVerified(draft.customerAddressVerified);
        if (draft.customerLat !== undefined) setCustomerLat(draft.customerLat);
        if (draft.customerLng !== undefined) setCustomerLng(draft.customerLng);
        setJobSummary(draft.jobSummary);
        setNotes(draft.notes);
        setLineItems(draft.lineItems as EditableLineItem[]);
        setMaterials(draft.materials as EditableMaterial[]);
        setPartsAllocation(draft.partsAllocation ?? {});
      }
      setDraftRestored(true);
    });
    return () => {
      cancelled = true;
    };
    // Only restore once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.id]);

  useEffect(() => {
    // Don't write a draft until the restore step has settled —
    // otherwise the initial empty state can clobber a real draft on
    // the same tick the load resolves.
    if (!job?.id || !draftRestored) return;
    // SPT-296 — was a flat invoiceStatus check; switched to isLocked so
    // that when the user taps "Edit again" (forceEdit), their in-flight
    // edits get autosaved locally too. Without this, edits to a sent
    // invoice would only survive a Send-tap, never a screen dismissal.
    if (isLocked) return;
    const t = setTimeout(() => {
      saveDraft(job.id, {
        customerName,
        // SPT-247 — persist contact details in the local draft so they
        // survive a remount that lands before the 1500ms server save.
        customerAddress,
        customerEmail,
        customerPhone,
        customerAddressVerified,
        customerLat,
        customerLng,
        jobSummary,
        notes,
        lineItems,
        materials,
        partsAllocation,
      });
    }, 500);
    return () => clearTimeout(t);
  }, [
    job?.id,
    job?.invoiceStatus,
    draftRestored,
    customerName,
    customerAddress,
    customerEmail,
    customerPhone,
    customerAddressVerified,
    customerLat,
    customerLng,
    jobSummary,
    notes,
    lineItems,
    materials,
    partsAllocation,
  ]);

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

  // SPT-234 - HTML for the in-app Review mode WebView. Same HTML the
  // PDF + email use, so the electrician's preview is byte-for-byte
  // what the customer receives. Memoised so we only rebuild when the
  // visible fields change, not on every keystroke.
  const previewHtml = useMemo(() => {
    return buildInvoicePreviewHtml({
      electricianName: electrician?.business_name ?? 'Electrician',
      electricianPhone: electrician?.phone ?? undefined,
      electricianEmail: user?.email ?? undefined,
      companyLogoUrl: (electrician as any)?.invoice_logo_url ?? undefined,
      brandColor: (electrician as any)?.invoice_brand_color ?? undefined,
      secondaryColor: (electrician as any)?.invoice_secondary_color ?? undefined,
      buttonText: (electrician as any)?.invoice_button_text ?? undefined,
      customerName: customerName || 'Customer',
      customerAddress: customerAddress || undefined,
      jobSummary: jobSummary || 'Electrical work',
      lineItems: lineItems.map(({ id, ...rest }) => rest),
      materials: materials
        .filter((m) => partsAllocation[m.id] !== 'electrician')
        .map(({ id, ...rest }) => rest),
      totalAmount: grandTotal,
      invoiceDate: new Date().toISOString().slice(0, 10),
      jobId: job?.id ?? 'preview',
      notes: notes || undefined,
    });
  }, [
    electrician, user, customerName, customerAddress, jobSummary, lineItems,
    materials, partsAllocation, grandTotal, notes, job?.id,
  ]);

  // SPT-175/176 follow-up — debounced server-side persist of the
  // in-flight invoice state so the JobsList and JobDetail screens
  // can reflect work-in-progress totals before the user taps Send.
  //
  // SPT-197 — originally this only saved customer name/address/
  // summary; line_items, materials and totals were skipped, so a
  // user typing £210 then back-arrowing would see £0 on the lead
  // card. Now we also persist line items, materials, and the
  // grandTotal-derived total_estimate_low/high so the list view
  // converges to the live invoice total without waiting for Send.
  //
  // 1500ms quiet period — longer than the AsyncStorage debounce so
  // we don't hit the DB every keystroke.
  useEffect(() => {
    if (!job?.id || !draftRestored) return;
    if (job.invoiceStatus === 'paid') return;
    const t = setTimeout(async () => {
      try {
        const { data: existing } = await supabase
          .from('jobs')
          .select('quote, official_quote')
          .eq('id', job.id)
          .maybeSingle();
        const baseQuote = (existing?.quote ?? {}) as Record<string, any>;
        const baseOfficial = (existing?.official_quote ?? null) as Record<string, any> | null;

        const cleanLineItems = lineItems.map(({ id, ...rest }) => rest);
        const cleanMaterials = materials.map(({ id, ...rest }) => rest);

        // Only overwrite the AI estimate range with grandTotal once
        // the user has actually entered numbers — guards against a
        // mount-time write clobbering a useful AI estimate with 0.
        const hasUserInput =
          grandTotal > 0 &&
          (lineItems.some((li) => li.estimated_cost > 0 || li.estimated_hours > 0) ||
            materials.some((m) => m.estimated_cost > 0));

        const updates: Record<string, any> = {
          quote: {
            ...baseQuote,
            customer_name: customerName || baseQuote.customer_name || '',
            customer_address: customerAddress || baseQuote.customer_address || null,
            // SPT-227 — embed email + phone on the quote too so
            // historical / archival reads see the same value.
            customer_email: customerEmail.trim() || null,
            customer_phone: customerPhone.trim() || null,
            job_summary: jobSummary || baseQuote.job_summary || '',
            line_items: cleanLineItems,
            materials: cleanMaterials,
            ...(hasUserInput
              ? {
                  total_estimate_low: grandTotal,
                  total_estimate_high: grandTotal,
                }
              : {}),
          },
          customer_lat: customerLat ?? null,
          customer_lng: customerLng ?? null,
          customer_address_verified: customerAddressVerified,
          // SPT-227 — top-level columns drive contact rows on JobDetail.
          customer_email: customerEmail.trim() || null,
          customer_phone: customerPhone.trim() || null,
        };
        if (baseOfficial) {
          updates.official_quote = {
            ...baseOfficial,
            customer_name: customerName,
            customer_address: customerAddress || undefined,
            job_summary: jobSummary,
            notes,
            line_items: cleanLineItems,
            materials: cleanMaterials,
            ...(hasUserInput
              ? {
                  total_estimate_low: grandTotal,
                  total_estimate_high: grandTotal,
                }
              : {}),
          };
        }
        await supabase.from('jobs').update(updates).eq('id', job.id);
      } catch (err) {
        console.warn('[OfficialQuote] auto-persist failed:', err);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [
    job?.id,
    job?.invoiceStatus,
    draftRestored,
    customerName,
    customerAddress,
    customerEmail,
    customerPhone,
    customerLat,
    customerLng,
    customerAddressVerified,
    jobSummary,
    notes,
    lineItems,
    materials,
    grandTotal,
  ]);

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
        'Add your bank details so customers can pay you. Takes a minute.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Set up', onPress: () => (navigation as any).navigate('BankDetails') },
        ],
      );
      return false;
    }

    if (lineItems.length === 0) {
      Alert.alert('No Line Items', 'Add at least one task to the invoice.');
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
      customer_address: customerAddress || undefined,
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
      Alert.alert('Error', 'Failed to save the invoice. Try again.');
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
      Alert.alert('Apple Pay unavailable', 'Restart the app, or use Send Payment Link instead.');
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
                Alert.alert('Couldn’t start payment', 'Try again or use Send Payment Link.');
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
              // SPT-175 — invoice is now persisted server-side; the
              // local draft is no longer the source of truth.
              clearDraft(job.id).catch(() => {});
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
              Alert.alert('Payment failed', err?.message ?? 'Try again.');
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
      // SPT-310 — paymentUrl is the raw Stripe Checkout URL (internal).
      // redirectUrl wraps it via pay-redirect so we capture an
      // 'invoice_link_clicked' event before the customer hits Stripe.
      // Email + SMS bodies use redirectUrl so every click is tracked;
      // paymentUrl stays for internal callers that don't need tracking.
      let paymentUrl: string | undefined;
      let customerLinkUrl: string | undefined;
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
        customerLinkUrl = result.redirectUrl;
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
        // SPT-305 — picker chooses Apple Mail / Gmail / Outlook based on
        // which apps are installed. Apple Mail still gets the PDF attached;
        // third-party apps go via URL scheme (text + Stripe link only).
        dispatchResult = await presentEmailClientPickerAndSend({
          // SPT-306 — live form state, not the stale persisted job prop.
          recipientEmail: customerEmail.trim(),
          electricianName: electrician?.business_name ?? 'Electrician',
          electricianPhone: electrician?.phone ?? undefined,
          electricianEmail: user?.email ?? undefined,
          // SPT-235 — invoice_logo_url is separate from the profile avatar (logo_url).
      companyLogoUrl: (electrician as any)?.invoice_logo_url ?? undefined,
          // SPT-217 / SPT-232 — branding goes out with the email + PDF.
          brandColor: (electrician as any)?.invoice_brand_color ?? undefined,
          secondaryColor: (electrician as any)?.invoice_secondary_color ?? undefined,
          buttonText: (electrician as any)?.invoice_button_text ?? undefined,
          customerName,
          // SPT-306 — live state. The customerAddress useState is the
          // form-truth; job.quote.customer_address can lag the typing.
          customerAddress: customerAddress.trim() || undefined,
          jobSummary,
          lineItems: lineItems.map(({ id, ...rest }) => rest),
          materials: customerMaterials,
          totalAmount: grandTotal,
          jobId: job.id,
          notes: notes || undefined,
          // SPT-310 — customer email gets the tracked redirect URL.
          paymentUrl: customerLinkUrl ?? paymentUrl,
        });
      } else {
        dispatchResult = await sendInvoiceViaSMS({
          // SPT-306 — live form state, not the stale persisted job prop.
          phone: customerPhone.trim(),
          electricianName: electrician?.business_name ?? 'Electrician',
          customerName,
          totalAmount: grandTotal,
          jobSummary,
          // SPT-310 — same: SMS recipient gets the tracked redirect URL.
          paymentUrl: customerLinkUrl ?? paymentUrl,
        });
      }

      const markSentAndGoBack = async () => {
        await sendJobInvoice(job.id, grandTotal);
        // SPT-175 — invoice is now persisted server-side; the
        // local draft is no longer the source of truth.
        clearDraft(job.id).catch(() => {});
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
          'Invoice saved as draft. Resend from the job detail page anytime.',
        );
        navigation.goBack();
        return;
      }

      // 'cancelled' — user either dismissed the composer, used the mailto/sms
      // fallback (which we can't observe), or tapped Save Draft. Ask them
      // directly rather than silently marking the customer as chased.
      Alert.alert(
        'Did you send the invoice?',
        `If you tapped Send in ${method === 'email' ? 'Mail' : 'Messages'}, confirm to mark this job as invoiced.`,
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

    // SPT-237 - Send Invoice is now a single primary CTA. Tapping it goes
    // straight to the native email composer with the PDF attached and a
    // Pay button in the email body. No intermediate "how would you
    // like to send it?" sheet - that split the user across three
    // diverging paths (email / SMS / open payment page) and muddied the
    // mental model. Falls back to SMS only when no email is on file.
    // Collect with Apple Pay (the outline button next to this one)
    // remains the in-person path.
    //
    // SPT-306 — read from live form state, NOT job.customerEmail /
    // job.customerPhone. The persisted `job` prop only updates after
    // the 500ms debounce + server roundtrip; tapping Send immediately
    // after typing an email would otherwise hit the "Add customer
    // contact" branch even though the email is right there on screen.
    const liveEmail = customerEmail.trim();
    const livePhone = customerPhone.trim();

    if (liveEmail) {
      await dispatchInvoice('email');
      return;
    }

    if (livePhone) {
      Alert.alert(
        'No email on file',
        `${customerName} does not have an email address on file. Send by SMS instead, or go back and add an email.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => navigation.goBack() },
          { text: 'Send by SMS', onPress: () => dispatchInvoice('sms') },
        ],
      );
      return;
    }

    Alert.alert(
      'Add customer contact',
      `Add an email or phone number for ${customerName} before sending the invoice. The draft has been saved.`,
      [{ text: 'OK', onPress: () => navigation.goBack() }],
    );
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
      <View style={[styles.sheetRoot, { paddingTop: insets.top }]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Invoice</Text>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={styles.sheetClose}
           accessibilityRole="button">
            <Ionicons name="close" size={18} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>
        <View style={styles.centered}>
          <Text style={styles.errorText}>Job not found.</Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.sheetRoot}>
      {/* SPT-206 — sheet-style header. Left: title. Right: voice
          toggle + close X. Mirrors LinkJobPicker / EditCustomer /
          ReferJob. */}
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Invoice</Text>
        <View style={styles.sheetHeaderRight}>
          {/* SPT-234 - voice dictation only applies in Edit mode. */}
          {mode === 'edit' && (
            <TouchableOpacity
              onPress={() => {
                if (voiceMode) { voice.cancel(); setVoiceMode(false); }
                else setVoiceMode(true);
              }}
              hitSlop={10}
              style={styles.sheetClose}
             accessibilityRole="button">
              <Ionicons
                name={voiceMode ? 'create-outline' : 'mic-outline'}
                size={18}
                color={voiceMode ? colors.accent : colors.text.secondary}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => {
              if (voiceMode) { voice.cancel(); setVoiceMode(false); }
              else navigation.goBack();
            }}
            hitSlop={10}
            style={styles.sheetClose}
           accessibilityRole="button">
            <Ionicons name="close" size={18} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* SPT-234 - Edit | Review segmented control. Review renders the
          live invoice HTML in a pinch-zoom WebView; form state is
          preserved across toggles. */}
      <View style={styles.modeToggleRow}>
        <TabFilter
          tabs={['Edit', 'Review']}
          activeTab={mode === 'edit' ? 'Edit' : 'Review'}
          onTabChange={(tab) => {
            if (voiceMode && tab === 'Review') {
              voice.cancel();
              setVoiceMode(false);
            }
            setMode(tab === 'Review' ? 'review' : 'edit');
          }}
        />
      </View>

      {voiceMode && mode === 'edit' && (
        <VoiceDictationOverlay
          voice={voice}
          topOffset={52}
          hint={voice.isProcessing ? 'Parsing your invoice' : undefined}
        />
      )}

      {/* SPT-56 — replaced KeyboardAvoidingView with manual keyboard-height
          handling on the bottom bar. KAV's behaviour was unreliable on
          iPhone / iOS 26; the ScrollView's automaticallyAdjustKeyboardInsets
          still handles field-focus scrolling. */}
      <View style={{ flex: 1 }}>
        {/* SPT-234 - mode === 'edit' renders the form. mode === 'review'
            renders the live invoice in a pinch-zoom WebView below.
            Field state lives in useState at component scope so it
            survives the swap. */}
        {mode === 'edit' && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/*
            Estimate reference — subtle inline pre-amble.
            SPT-60 originally framed this as Min/Max from the AI
            estimate. SPT-197 (2026-05-06): if the user has typed
            real line items / materials so grandTotal > 0, show
            that single number ("Invoice total: £200") instead of
            the AI's Min/Max range — which on a manual invoice
            would otherwise read 'Min £0.00 — Max £0.00' forever.
            Falls back to the original Min/Max when there's an AI
            estimate AND the user hasn't typed anything yet.
          */}
          <Text style={styles.estimateRefText}>
            {grandTotal > 0
              ? `Invoice total: ${formatGBP(grandTotal)}`
              : (estimate?.total_estimate_high ?? 0) > 0
                ? `Original estimate: ${formatGBPRange(estimate?.total_estimate_low ?? 0, estimate?.total_estimate_high ?? 0)}`
                : 'Add tasks or parts to set the price.'}
          </Text>

          {/* SPT-175/176 follow-up — Customer name + address + job
              description are now all editable from the invoice sheet.
              Whatever the electrician types here lands on the lead
              detail page automatically (hero card, Apple Maps
              thumbnail, contact rows). */}
          <View style={styles.formCard}>
            <TextInput
              style={styles.formInput}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Customer name"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
              editable={!isLocked}
            />
            <View style={styles.formDivider} />
            <AddressAutocomplete
              value={customerAddress}
              onChange={({ address: a, lat, lng, verified }) => {
                setCustomerAddress(a);
                setCustomerLat(lat);
                setCustomerLng(lng);
                setCustomerAddressVerified(verified);
              }}
              placeholder="Address"
              textInputStyle={styles.formInput}
              editable={!isLocked}
            />
            <View style={styles.formDivider} />
            {/* SPT-227 — customer email + phone moved into the invoice
                sheet so there's no separate "Edit customer details"
                action. Both auto-persist alongside the rest of the form. */}
            <TextInput
              style={styles.formInput}
              value={customerEmail}
              onChangeText={setCustomerEmail}
              placeholder="Customer email"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              editable={!isLocked}
            />
            <View style={styles.formDivider} />
            <TextInput
              style={styles.formInput}
              value={customerPhone}
              onChangeText={setCustomerPhone}
              placeholder="Customer phone"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="phone-pad"
              editable={!isLocked}
            />
            <View style={styles.formDivider} />
            <TextInput
              style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
              value={jobSummary}
              onChangeText={setJobSummary}
              placeholder="Job description"
              placeholderTextColor={colors.text.tertiary}
              multiline
              editable={!isLocked}
            />
          </View>

          {/* Tasks & Labour */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Tasks & Labour</Text>
            {!isLocked && (
              <TouchableOpacity onPress={addLineItem} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
              </TouchableOpacity>
            )}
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
                  editable={!isLocked}
                />
                {!isLocked && (
                  <TouchableOpacity onPress={() => removeLineItem(li.id)} style={{ padding: spacing.md }} accessibilityRole="button">
                    <Ionicons name="close" size={18} color={colors.text.tertiary} />
                  </TouchableOpacity>
                )}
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
                    editable={!isLocked}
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
                    editable={!isLocked}
                  />
                </View>
              </View>
            </View>
          ))}

          {lineItems.length === 0 && !isLocked && (
            <TouchableOpacity style={styles.addBtn} onPress={addLineItem} activeOpacity={0.7} accessibilityRole="button">
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.addBtnText}>Add a task</Text>
            </TouchableOpacity>
          )}

          {/* Parts & Materials */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Parts & Materials</Text>
            {!isLocked && (
              <TouchableOpacity onPress={addMaterial} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
              </TouchableOpacity>
            )}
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

          {!isLocked && (
            <TouchableOpacity style={styles.addBtn} onPress={addMaterial} activeOpacity={0.7} accessibilityRole="button">
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.addBtnText}>
                {materials.length === 0 ? 'Add a part' : 'Add another part'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Notes */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Notes</Text>
          </View>
          <View style={styles.formCard}>
            <TextInput
              style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes (optional)"
              placeholderTextColor={colors.text.tertiary}
              multiline
              editable={!isLocked}
            />
          </View>

          {/* Totals */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Totals</Text>
          </View>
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

          {/* SPT-230 - bottom spacer collapses when the keyboard is up.
              When down, 120pt reserves room so the last field clears the
              floating bottom bar. When up, the bottom bar lifts itself
              above the keyboard, so the reservation would just create
              a huge scrollable empty void below the form. */}
          <View style={{ height: keyboardUp ? spacing.lg : 120 }} />
        </ScrollView>
        )}

        {mode === 'review' && (
          <View style={styles.reviewContainer}>
            {WebView ? (
              <WebView
                originWhitelist={['*']}
                source={{ html: previewHtml }}
                style={styles.reviewWebView}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                scalesPageToFit
                bounces
                automaticallyAdjustContentInsets={false}
                contentInsetAdjustmentBehavior="never"
                // Inject a viewport meta tag so pinch-zoom + a sensible
                // default scale work even though buildInvoiceHtml is
                // print-oriented (700px container).
                injectedJavaScriptBeforeContentLoaded={`
                  (function() {
                    var meta = document.createElement('meta');
                    meta.name = 'viewport';
                    meta.content = 'width=720, initial-scale=0.51, minimum-scale=0.4, maximum-scale=4, user-scalable=yes';
                    document.head.appendChild(meta);
                  })();
                  true;
                `}
              />
            ) : (
              <View style={styles.reviewFallback}>
                <Ionicons name="construct-outline" size={32} color={colors.text.tertiary} />
                <Text style={styles.reviewFallbackTitle}>Rebuild required</Text>
                <Text style={styles.reviewFallbackBody}>
                  In-app preview needs the latest native build. Run{' '}
                  <Text style={{ fontWeight: '600' }}>expo prebuild</Text> + an Xcode
                  rebuild, or switch back to Edit to continue.
                </Text>
              </View>
            )}
          </View>
        )}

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
        {/* SPT-296 — when this invoice has already been sent / paid,
            swap the Send + Collect CTAs for a single "Edit again"
            button. Tapping flips forceEdit -> true and the form
            unlocks in place, mirroring the cert side's
            ellipsis > Edit path (SPT-291). */}
        {isLocked ? (
          <TouchableOpacity
            style={styles.bottomBtnPrimary}
            onPress={() => setForceEdit(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Ionicons name="create-outline" size={16} color={colors.white} />
            <Text style={styles.bottomBtnPrimaryText}>Edit again</Text>
          </TouchableOpacity>
        ) : (
          <>
            {/* SPT-206 — Pareto buttons. Two outcomes only:
                  • Send Invoice          — customer not present (~80% of jobs)
                  • Collect with Apple Pay — customer present, Apple Pay
                                             sheet opens on the merchant's
                                             phone for customer Face-ID
                                             confirmation. SPT-307 renamed
                                             this from the misleading 'Tap
                                             to Pay' (which suggested NFC). */}
            <TouchableOpacity
              style={styles.bottomBtnPrimary}
              onPress={handleSave}
              disabled={saving || collecting}
              activeOpacity={0.7}
             accessibilityRole="button">
              {saving ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <>
                  <Ionicons name="paper-plane" size={16} color={colors.white} />
                  <Text style={styles.bottomBtnPrimaryText}>Send Invoice</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomBtnOutline}
              onPress={handleCollectNow}
              disabled={collecting || saving}
              activeOpacity={0.7}
             accessibilityRole="button">
              {collecting ? (
                <ActivityIndicator size="small" color={colors.text.primary} />
              ) : (
                <>
                  <Ionicons name="logo-apple" size={16} color={colors.text.primary} />
                  <Text style={styles.bottomBtnOutlineText}>Collect with Apple Pay</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // SPT-206 — sheet container + header. Mirrors LinkJobPicker /
  // EditCustomer / ReferJob exactly.
  sheetRoot: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sheetClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // SPT-234 - Edit | Review segmented control row, sat directly under
  // the sheet header. Pulled in slightly with horizontal padding so it
  // doesn't run edge-to-edge.
  modeToggleRow: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
  },
  // SPT-234 - Review mode WebView container. Plain white background so
  // there's no flash before the invoice HTML paints.
  reviewContainer: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  reviewWebView: {
    flex: 1,
    backgroundColor: colors.bg.card,
  },
  reviewFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    gap: spacing.md,
  },
  reviewFallbackTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  reviewFallbackBody: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
  },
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

  // Totals
  totalsCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginTop: spacing.md,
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
    fontWeight: '500',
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
    fontWeight: '500',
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
});
