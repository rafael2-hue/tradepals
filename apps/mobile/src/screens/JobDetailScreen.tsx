import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Share,
  Linking,
  ScrollView,
  TextInput,
  Platform,
  Image,
  ActivityIndicator,
  Keyboard,
  ActionSheetIOS,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, Button, Divider, EstimateRangeBar } from '../components/ui';
// PartCard removed — no supplier APIs connected yet
import { Job, QuoteStage } from '../types/job';
import { Quote } from '../types/quote';
import { useAuth } from '../contexts/AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import { updateJobPaymentStatus, deleteJob, updateJobNotes, sendJobInvoice, loadJobs } from '../lib/storage';
import { sendInvoice } from '../lib/stripe';
import * as WebBrowser from 'expo-web-browser';
import * as Clipboard from 'expo-clipboard';
import { sendPushNotification } from '../lib/notifications';
import { generateInvoicePdf, sendInvoiceViaEmail, sendInvoiceViaSMS } from '../lib/invoice-pdf';
import { geocodeAddress, GeoCoord } from '../lib/geocoding';

// SPT-103 — react-native-maps is a native dep added alongside the
// signature-canvas work for SPT-117. Lazy-loaded so the dev client can
// keep running without it (the existing build doesn't include the
// native module yet — it'll show a graceful fallback card until the
// next Xcode rebuild).
let MapViewLib: any = null;
try {
  MapViewLib = require('react-native-maps');
} catch {
  console.log('[JobDetail] react-native-maps not available — fallback card');
}
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo, Feature, SubscriptionTier } from '../lib/subscription';
import { formatGBP, formatGBPRange } from '../lib/utils';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { loadCertificatesForJob } from '../lib/eicr-storage';
import { CERTIFICATE_TYPE_INFO } from '../types/certificate';
import { EICRCertificate } from '../types/eicr';
import { getReferralForJob } from '../lib/referrals';
import { supabase } from '../lib/supabase';
import { Referral } from '../types/referral';
import { loadJobEvents } from '../lib/job-events';
import { usePostHog } from 'posthog-react-native';
import { trackInvoicePaid } from '../lib/analytics';
import { JobEvent } from '../types/job-event';
import ActivityTimeline from '../components/ActivityTimeline';
import QuoteCalibrationRow from '../components/QuoteCalibrationRow';



/**
 * Compare the Invoice and the Original Estimate to decide if the estimate
 * should be shown. Returns true when they're substantively the same (same
 * total, same line items, same materials, same notes) — in which case the
 * estimate section is hidden to avoid duplicate content.
 */
function quotesAreIdentical(a: Quote, b: Quote): boolean {
  if (a.total_estimate_low !== b.total_estimate_low) return false;
  if (a.total_estimate_high !== b.total_estimate_high) return false;
  if ((a.notes || '') !== (b.notes || '')) return false;
  if ((a.job_summary || '') !== (b.job_summary || '')) return false;

  const aItems = a.line_items || [];
  const bItems = b.line_items || [];
  if (aItems.length !== bItems.length) return false;
  for (let i = 0; i < aItems.length; i++) {
    if (aItems[i].description !== bItems[i].description) return false;
    if (aItems[i].estimated_cost !== bItems[i].estimated_cost) return false;
  }

  const aMats = a.materials || [];
  const bMats = b.materials || [];
  if (aMats.length !== bMats.length) return false;
  for (let i = 0; i < aMats.length; i++) {
    if (aMats[i].name !== bMats[i].name) return false;
    if (aMats[i].quantity !== bMats[i].quantity) return false;
    if (aMats[i].estimated_cost !== bMats[i].estimated_cost) return false;
  }

  return true;
}

// Semantic status colours — see JobsListScreen.tsx for the canonical mapping.
// Orange = pending attention. Blue = money in motion. Green = done. Red = error.
// SPT-183 — factory takes the live palette so badges follow the
// active light/dark theme.
const buildStatusLabel = (
  colors: ReturnType<typeof useColors>,
): Record<string, { label: string; color: string; bg: string }> => ({
  unpaid: { label: 'Estimate Sent', color: colors.status.warning, bg: colors.statusBg.warning },
  requested: { label: 'Requested', color: colors.status.warning, bg: colors.statusBg.warning },
  accepted: { label: 'Accepted', color: colors.status.warning, bg: colors.statusBg.warning },
  invoiced: { label: 'Invoice Sent', color: colors.payment, bg: colors.statusBg.info },
  paid: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
  held: { label: 'On Hold', color: colors.payment, bg: colors.statusBg.info },
  captured: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
  released: { label: 'Completed', color: colors.status.success, bg: colors.statusBg.success },
  refunded: { label: 'Refunded', color: colors.status.error, bg: colors.statusBg.error },
});

// SPT-103 — customer location card on JobDetail. Lazy-loads
// react-native-maps so the dev client without the native module just
// shows the fallback "Map will appear after rebuild" hint. Once the
// native module is available, geocodes the address (Nominatim, cached)
// and renders a static MapView centred on the pin.
//
// SPT-120 — when the job has stored coords from the
// AddressAutocomplete picker, skip geocoding entirely and pin straight
// from the stored values. Verified coords land instantly with no
// network round-trip and no risk of the geocoder failing.
function LocationMapCard({
  address,
  storedLat,
  storedLng,
  addressVerified,
}: {
  address: string;
  storedLat?: number;
  storedLng?: number;
  /** SPT-151 — true when coords came from the AddressAutocomplete
   *  picker (SPT-120). Apple Maps directions use the address text
   *  rather than our coords when this is false, because Apple's
   *  geocoder is generally more accurate for UK addresses than the
   *  Nominatim fallback we use locally. */
  addressVerified?: boolean;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const hasStored = storedLat != null && storedLng != null;
  const [coord, setCoord] = useState<GeoCoord | null>(
    hasStored ? { lat: storedLat!, lng: storedLng! } : null,
  );
  const [loading, setLoading] = useState(!hasStored);

  useEffect(() => {
    if (hasStored) return; // SPT-120 — stored coords win, no geocode
    let cancelled = false;
    (async () => {
      const result = await geocodeAddress(address);
      if (!cancelled) {
        setCoord(result);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address, hasStored]);

  // SPT-103 follow-up — tapping the card hands off to the OS maps app
  // with driving directions from the user's current location to the
  // job. iOS opens Apple Maps; Android falls back to Google Maps via
  // the universal-link form. We prefer coords when available because
  // they're always exact; otherwise we pass the formatted address and
  // let Maps geocode it. The handoff doesn't need any permissions on
  // our side — Maps asks for the user's location itself.
  const handleOpenDirections = async () => {
    // SPT-151 — prefer coords ONLY when they came from the
    // autocomplete picker (verified). Otherwise hand the raw address
    // text to Apple/Google Maps and let their (better) geocoder
    // resolve it; our Nominatim fallback often lands on the postcode
    // centroid rather than the exact house, which is what users were
    // seeing as "wrong address on Apple Maps".
    const useExactCoords = coord && addressVerified;
    const dest = useExactCoords
      ? `${coord!.lat},${coord!.lng}`
      : encodeURIComponent(address);
    // Also include the address as `q=` so Apple Maps shows it as the
    // destination label even when we're sending coords.
    const labelQuery = useExactCoords ? `&q=${encodeURIComponent(address)}` : '';
    const appleUrl = `https://maps.apple.com/?daddr=${dest}${labelQuery}&dirflg=d`;
    const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${dest}`;

    const openUrl = async (url: string) => {
      try {
        await Linking.openURL(url);
      } catch {
        Alert.alert(
          "Couldn't open Maps",
          `Copy this address and open Maps manually:\n\n${address}`,
        );
      }
    };

    // SPT-333 — Android has no Apple Maps; open Google straight away.
    if (Platform.OS !== 'ios') {
      await openUrl(googleUrl);
      return;
    }

    // iOS — let the customer pick between Apple Maps and Google Maps.
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Open directions in',
        options: ['Apple Maps', 'Google Maps', 'Cancel'],
        cancelButtonIndex: 2,
      },
      (idx) => {
        if (idx === 0) openUrl(appleUrl);
        else if (idx === 1) openUrl(googleUrl);
      },
    );
  };

  // Discrete pin+address caption that sits below the map — same
  // markup whether the map renders or we're showing a placeholder, so
  // the visual rhythm stays consistent across every lead stage. Adds a
  // "Get directions" hint on the right so the tap target is obvious.
  const captionRow = (
    <View style={styles.mapCaptionRow}>
      <Ionicons name="location-outline" size={13} color={colors.text.tertiary} />
      <Text style={styles.mapCaption} numberOfLines={1}>
        {address}
      </Text>
      <Text style={styles.mapCaptionHint}>Get directions</Text>
      <Ionicons name="chevron-forward" size={12} color={colors.text.tertiary} />
    </View>
  );

  // Native module not built into the current dev client OR geocode in
  // flight OR Nominatim couldn't resolve the address — render a calm
  // skeleton placeholder of the same height as the live map so the lead
  // page doesn't lose vertical real estate at any stage. This is
  // deliberately quiet — no error copy — because the address row above
  // and the caption below already tell the user where the job is.
  const MapView = MapViewLib?.default;
  const Marker = MapViewLib?.Marker;
  const showLiveMap = !!MapViewLib && !loading && !!coord;

  return (
    <TouchableOpacity
      style={styles.mapInline}
      activeOpacity={0.85}
      onPress={handleOpenDirections}
      accessibilityRole="button"
      accessibilityLabel={`Open directions to ${address}`}
    >
      {showLiveMap ? (
        // SPT-103 follow-up — pointerEvents="none" on the MapView lets
        // the parent TouchableOpacity catch the tap. Without it, the
        // map intercepts touches and the directions handoff never
        // fires.
        <View pointerEvents="none">
          <MapView
            style={styles.mapInlineView}
            initialRegion={{
              latitude: coord!.lat,
              longitude: coord!.lng,
              latitudeDelta: 0.008,
              longitudeDelta: 0.008,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
          >
            <Marker coordinate={{ latitude: coord!.lat, longitude: coord!.lng }} />
          </MapView>
        </View>
      ) : (
        <View style={[styles.mapInlineView, styles.mapInlinePlaceholder]}>
          <Ionicons
            name="map-outline"
            size={20}
            color={colors.text.tertiary}
          />
        </View>
      )}
      {/* Floating directions badge top-right so the tap target is
          discoverable even on a glance. */}
      <View style={styles.directionsBadge} pointerEvents="none">
        <Ionicons name="navigate" size={13} color={colors.white} />
      </View>
      {captionRow}
    </TouchableOpacity>
  );
}

export default function JobDetailScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, aiTraining, electrician } = useAuth();
  const posthog = usePostHog();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();
  const passedJob: Job | undefined = route.params?.job;
  const [job, setJob] = useState<Job | null>(passedJob ?? null);

  // SPT-175/176 follow-up — re-fetch the job from DB whenever the
  // screen comes back into focus, so changes made on OfficialQuote
  // (customer name / address / job description / line items) land
  // here automatically without the user needing to navigate via a
  // specific callback path. Lighter than a full subscription —
  // user-perceived "I edited the invoice, the lead page reflects it
  // when I tap back" is what matters.
  useFocusEffect(
    useCallback(() => {
      const id = passedJob?.id;
      const electricianId = user?.id;
      if (!id || !electricianId) return;
      let cancelled = false;
      loadJobs(electricianId).then((all) => {
        if (cancelled) return;
        const fresh = all.find((j) => j.id === id);
        if (fresh) setJob(fresh);
      });
      return () => {
        cancelled = true;
      };
    }, [passedJob?.id, user?.id]),
  );

  // SPT-211 — explicitly hide the floating tab pill while on JobDetail.
  // hideTabOnSubScreens in App.tsx already does this via the nav state,
  // but cross-tab navigation (Home → Jobs/JobDetail) sometimes leaves
  // the pill visible due to a render-order race where the Jobs tab's
  // nested state hasn't propagated when FloatingTabBar reads it. The
  // explicit visibility flag is belt-and-braces — it always wins
  // SPT-218 — pill auto-hides on non-root screens now (FloatingTabBar
  // reads nav state). Per-screen useFocusEffect override removed.

  const [openSection, setOpenSection] = useState<string | null>(null);
  const toggleSection = (key: string) => setOpenSection(openSection === key ? null : key);
  const [menuVisible, setMenuVisible] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [showAddNote, setShowAddNote] = useState(false);
  // Index of the note currently being edited (null = not editing).
  const [editingNoteIndex, setEditingNoteIndex] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [userTier, setUserTier] = useState<SubscriptionTier>('free');
  const [linkedCerts, setLinkedCerts] = useState<EICRCertificate[]>([]);
  // SPT-41 — referral context for this job (populated async when the job loads).
  const [referral, setReferral] = useState<Referral | null>(null);
  const [referrerName, setReferrerName] = useState<string | null>(null);
  const [refereeName, setRefereeName] = useState<string | null>(null);
  const [jobEvents, setJobEvents] = useState<JobEvent[]>([]);

  // Load linked certificates for this job
  React.useEffect(() => {
    if (passedJob?.id) {
      loadCertificatesForJob(passedJob.id).then(setLinkedCerts);
    }
  }, [passedJob?.id]);

  // SPT-86 — lifecycle events for the timeline
  React.useEffect(() => {
    if (passedJob?.id) {
      loadJobEvents(passedJob.id).then(setJobEvents);
    }
  }, [passedJob?.id]);

  // SPT-41 — pull the referral row + the counterparty's display name so we
  // can render the "Referred by / Referred to" context card.
  React.useEffect(() => {
    if (!passedJob?.id) return;
    let cancelled = false;
    (async () => {
      const ref = await getReferralForJob(passedJob.id);
      if (cancelled || !ref) return;
      setReferral(ref);
      const otherId = ref.referrer_id === user?.id ? ref.referee_id : ref.referrer_id;
      if (!otherId) {
        // No referee yet (pending invite path) — show the email instead.
        setRefereeName(ref.referee_email);
        return;
      }
      const { data } = await supabase
        .from('electricians')
        .select('id, business_name, contact_name')
        .eq('id', otherId)
        .maybeSingle();
      if (cancelled || !data) return;
      const name = data.business_name || data.contact_name || 'Electrician';
      if (ref.referrer_id === user?.id) setRefereeName(name);
      else setReferrerName(name);
    })();
    return () => {
      cancelled = true;
    };
  }, [passedJob?.id, user?.id]);

  // ScrollView ref so we can scroll to the notes input when the keyboard opens.
  const scrollViewRef = useRef<ScrollView>(null);

  // SPT-152 — Realtime subscription on this specific job. When the
  // Stripe webhook flips payment_status / invoice_status / paid_at on
  // the row, merge the new values into local state so the pipeline
  // tracker advances to "Paid" automatically and any payment-status
  // pill updates without a manual refresh.
  React.useEffect(() => {
    if (!passedJob?.id) return;
    const channel = supabase
      .channel(`job-detail:${passedJob.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'jobs',
          filter: `id=eq.${passedJob.id}`,
        },
        (payload) => {
          const r = payload.new as Record<string, any>;
          setJob((prev) => {
            if (!prev) return prev;
            const nextStatus =
              (r.payment_status as Job['paymentStatus']) ?? prev.paymentStatus;
            // SPT-295 — fire trackInvoicePaid exactly once when the
            // webhook transitions us into 'paid'. Skip if we were
            // already paid (idempotent webhook replays don't double-count).
            if (
              nextStatus === 'paid' &&
              prev.paymentStatus !== 'paid' &&
              prev.invoiceAmount != null
            ) {
              trackInvoicePaid(posthog, prev.invoiceAmount);
            }
            return {
              ...prev,
              paymentStatus: nextStatus,
              invoiceStatus: r.invoice_status ?? prev.invoiceStatus,
              invoiceAmount: r.invoice_amount ?? prev.invoiceAmount,
              invoicePaidAt: r.invoice_paid_at ? new Date(r.invoice_paid_at).getTime() : prev.invoicePaidAt,
              invoiceSentAt: r.invoice_sent_at ? new Date(r.invoice_sent_at).getTime() : prev.invoiceSentAt,
              completedAt: r.completed_at ? new Date(r.completed_at).getTime() : prev.completedAt,
              commissionAmount: r.commission_amount ?? prev.commissionAmount,
              commissionRate: r.commission_rate ?? prev.commissionRate,
              paymentUrl: r.payment_url ?? prev.paymentUrl,
            };
          });
          // Refresh the timeline + linked certs in case the webhook
          // added a payment_succeeded event.
          loadJobEvents(passedJob.id).then(setJobEvents);
        },
      )
      .subscribe();
    return () => {
      channel.unsubscribe();
    };
  }, [passedJob?.id]);

  // Load subscription tier
  React.useEffect(() => {
    if (user?.id) {
      getSubscriptionStatus(user.id).then((s) => setUserTier(s.tier));
    }
  }, [user?.id]);

  /** Gate a feature — returns true if allowed, shows upgrade alert if not */
  const requireFeature = (feature: Feature): boolean => {
    if (hasFeatureAccess(userTier, feature)) return true;
    const info = getFeatureUpgradeInfo(feature);
    Alert.alert(
      `${info.requiredTier} Plan Required`,
      `${info.name} is available on the ${info.requiredTier} plan and above. Upgrade to unlock this feature.`,
      [
        { text: 'Maybe Later', style: 'cancel' },
        { text: 'View Plans', onPress: () => navigation.navigate('Settings', { screen: 'Subscription' }) },
      ],
    );
    return false;
  };

  if (!job) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <View style={styles.notFoundContainer}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="alert-circle-outline" size={40} color={colors.status.error} />
          </View>
          <Text style={styles.notFoundTitle}>Job Not Found</Text>
          <Text style={styles.notFoundMessage}>
            The job data could not be loaded. Please go back and try again.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const statusLabel = buildStatusLabel(colors);
  const ps = statusLabel[job.paymentStatus] || statusLabel.unpaid;
  const hasOfficialQuote = !!job.officialQuote;
  // SPT-127 — Until SPT-41's claim-invite path is audited end-to-end, a
  // referred lead can land here with quote = null (the original AI estimate
  // didn't survive reassignment). Without this guard, every render below
  // crashes on activeQuote.notes / activeQuote.customer_address / etc.
  const activeQuote: Quote | null = job.officialQuote ?? job.quote ?? null;
  if (!activeQuote) {
    return (
      <ScreenContainer scroll={false} edges={['top']}>
        <ScreenHeader title="Lead" onBack={() => navigation.goBack()} />
        <View style={styles.notFoundContainer}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="alert-circle-outline" size={40} color={colors.status.error} />
          </View>
          <Text style={styles.notFoundTitle}>Quote data missing</Text>
          <Text style={styles.notFoundMessage}>
            We couldn’t load this lead’s quote details. Try pull-to-refresh on
            the Jobs list. If it keeps happening, the lead might have been
            referred before the original quote was finalised — ask the referrer
            to resend it.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const connectReady = !!electrician?.stripe_charges_enabled && !!electrician?.stripe_payouts_enabled;
  const requireConnect = (): boolean => {
    if (connectReady) return true;
    Alert.alert(
      'Finish payment setup',
      'Add your bank details so customers can pay you. Takes a minute.',
      [
        { text: 'Not now', style: 'cancel' },
        // SPT-94 — BankDetails lives in SettingsStack, not JobsStack.
        // Route via the parent Settings stack so the push resolves.
        { text: 'Set up', onPress: () => navigation.navigate('Settings' as never, { screen: 'BankDetails' } as never) },
      ],
    );
    return false;
  };

  const handleCreateInvoice = () => {
    if (!requireFeature('official_quotes')) return;
    if (!requireConnect()) return;
    navigation.navigate('OfficialQuote', { job });
  };

  const handleOpenPaymentPage = async () => {
    if (!user?.id || !job.officialQuote) return;
    if (!requireConnect()) return;
    const q = job.officialQuote;
    const amount = job.invoiceAmount ?? q.total_estimate_high ?? q.total_estimate_low ?? 0;
    // SPT-271 — was logging user.id on every Open Payment Page tap.
    // Dropped the PII; kept the diagnostic context for in-dev tracing.
    if (__DEV__) console.log('[JobDetail] openPaymentPage amount:', amount, 'jobId:', job.id);
    if (!amount || amount < 0.3 || amount > 999999) {
      Alert.alert('Invalid amount', `Invoice amount is £${amount}. Stripe requires at least £0.30 and at most £999,999.99.`);
      return;
    }
    try {
      // SPT-158 \u2014 Always call sendInvoice here (rather than reusing
      // job.paymentUrl) so we get a fresh `stripeCheckoutUrl` to open in
      // the browser. The wrapper URL (paymentUrl) is for the *customer*
      // who might open the link days later \u2014 the electrician opening it
      // RIGHT NOW should land directly on Stripe, not bounce through the
      // tradepals.co/pay/<id> wrapper that previously surfaced as a
      // marketing-looking page in the in-app browser.
      const result = await sendInvoice(
        job.id,
        user.id,
        amount,
        q.customer_name,
        job.customerEmail,
        job.customerPhone,
        q.job_summary,
      );
      const stripeCheckoutUrl = result.stripeCheckoutUrl;
      // SPT-329 \u2014 clipboard gets the TRACKED redirect URL so when the
      // electrician pastes it to the customer (WhatsApp / SMS / email),
      // that click logs an `invoice_link_clicked` event on the timeline.
      // The in-app browser still opens stripeCheckoutUrl directly
      // because the electrician's own preview tap shouldn't pollute
      // the customer-engagement signal.
      const customerLink = result.redirectUrl ?? result.paymentUrl;
      await Clipboard.setStringAsync(customerLink);
      Alert.alert(
        'Payment link copied',
        `The payment page is opening now. The link has also been copied to your clipboard \u2014 paste it to ${q.customer_name} so they can pay.`,
        [
          {
            text: 'Open',
            onPress: async () => {
              // SPT-102 \u2014 await browser close, then confirm whether the
              // link was actually shared before flipping to invoiced.
              await WebBrowser.openBrowserAsync(stripeCheckoutUrl);
              Alert.alert(
                'Did you send the invoice?',
                `If you shared the payment link with ${q.customer_name}, confirm here so we can mark this job as invoiced.`,
                [
                  { text: 'Not yet', style: 'cancel' },
                  {
                    text: 'Yes, sent',
                    onPress: async () => {
                      await sendJobInvoice(job.id, amount);
                      setJob((prev) =>
                        prev
                          ? {
                              ...prev,
                              paymentStatus: 'invoiced',
                              invoiceAmount: amount,
                              invoiceStatus: prev.invoiceStatus === 'none' ? 'sent' : prev.invoiceStatus,
                              invoiceSentAt: prev.invoiceSentAt ?? Date.now(),
                            }
                          : prev,
                      );
                    },
                  },
                ],
              );
            },
          },
        ],
      );
    } catch (err: any) {
      console.error('[JobDetail] openPaymentPage failed:', err?.message || err);
      Alert.alert('Couldn\u2019t open payment page', err?.message ?? 'Please try again.');
    }
  };

  /**
   * Send a previously-drafted invoice. Used when the electrician picked
   * "Later" in the invoice builder's Save & Send alert — the officialQuote
   * exists on the job but no Stripe session / email has been dispatched yet.
   *
   * This is a thin wrapper: no amount modal, no editing. It uses the totals
   * from the existing officialQuote, creates a Stripe Checkout session (with
   * retries), marks the job as invoiced, and opens the native email/SMS
   * composer. Graceful fallback if Stripe fails.
   */
  const handleSendInvoice = async () => {
    if (!requireFeature('invoicing')) return;
    if (!requireConnect()) return;
    if (!user?.id || !job.officialQuote) return;

    const q = job.officialQuote;
    const amount = q.total_estimate_high;

    if (!job.customerEmail && !job.customerPhone) {
      Alert.alert('No Contact Info', 'No email or phone number available for this customer.');
      return;
    }

    const dispatchInvoice = async (method: 'email' | 'sms') => {
      // SPT-76 — create the Stripe Checkout session first so jobs.payment_url
      // is persisted, but DO NOT flip local state to "sent" yet. We read the
      // composer's dispatch result and only mark sent on confirmed 'sent'
      // or explicit user confirmation in the "Did you send?" prompt.
      // SPT-167 — always mint a fresh Stripe Checkout session on resend.
      // The previous SPT-78 cache reused `job.paymentUrl`, which is fine
      // when the wrapper re-mints on visit, but with raw Stripe URLs the
      // cached one expires after 24h and goes dead. Stripe sessions are
      // cheap to create.
      let paymentUrl: string | undefined;
      try {
        const result = await sendInvoice(
          job.id,
          user.id,
          amount,
          q.customer_name,
          job.customerEmail,
          job.customerPhone,
          q.job_summary,
        );
        paymentUrl = result.paymentUrl;
      } catch (err: any) {
        console.error('[SendInvoice] Stripe Checkout creation failed:', err?.message || err);
      }

      let dispatchResult: 'sent' | 'cancelled' | 'failed';
      if (method === 'email') {
        dispatchResult = await sendInvoiceViaEmail({
          recipientEmail: job.customerEmail!,
          electricianName: electrician?.business_name ?? 'Electrician',
          electricianPhone: electrician?.phone ?? undefined,
          electricianEmail: user?.email ?? undefined,
          // SPT-235 — invoice_logo_url, separate from profile avatar (logo_url).
          companyLogoUrl: (electrician as any)?.invoice_logo_url ?? undefined,
          customerName: q.customer_name,
          customerAddress: q.customer_address ?? undefined,
          jobSummary: q.job_summary,
          lineItems: q.line_items,
          materials: q.materials,
          totalAmount: amount,
          jobId: job.id,
          notes: q.notes ?? undefined,
          paymentUrl,
        });
      } else {
        dispatchResult = await sendInvoiceViaSMS({
          phone: job.customerPhone!,
          electricianName: electrician?.business_name ?? 'Electrician',
          customerName: q.customer_name,
          totalAmount: amount,
          jobSummary: q.job_summary,
          paymentUrl,
        });
      }

      const markSent = async () => {
        await sendJobInvoice(job.id, amount);
        setJob((prev) =>
          prev
            ? {
                ...prev,
                paymentStatus: 'invoiced',
                invoiceAmount: amount,
                invoiceStatus: 'sent',
                invoiceSentAt: Date.now(),
              }
            : prev,
        );
      };

      if (dispatchResult === 'sent') {
        await markSent();
        return;
      }

      if (dispatchResult === 'failed') {
        Alert.alert(
          'Couldn’t open your ' + (method === 'email' ? 'mail' : 'messages') + ' app',
          'Saved as a draft. Resend it from this screen when you’re ready.',
        );
        return;
      }

      // 'cancelled' — user dismissed composer, used mailto/sms fallback, or
      // tapped Save Draft. Ask rather than silently marking sent.
      Alert.alert(
        'Did you send the invoice?',
        `If you tapped Send in ${method === 'email' ? 'Mail' : 'Messages'}, confirm here so we can mark this job as invoiced.`,
        [
          { text: 'Not yet', style: 'cancel' },
          { text: 'Yes, sent', onPress: markSent },
        ],
      );
    };

    const buttons: any[] = [];
    if (job.customerEmail) {
      buttons.push({ text: 'Send via Email', onPress: () => dispatchInvoice('email') });
    }
    if (job.customerPhone) {
      buttons.push({ text: 'Send via SMS', onPress: () => dispatchInvoice('sms') });
    }
    buttons.push({ text: 'Open payment page', onPress: () => handleOpenPaymentPage() });
    buttons.push({ text: 'Cancel', style: 'cancel' as const });

    Alert.alert(
      'Send Invoice',
      `Send this ${formatGBP(amount)} invoice to ${q.customer_name}?`,
      buttons,
    );
  };

  // Time ago helper
  const timeAgo = (ts: number) => {
    const diffMs = Date.now() - ts;
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 4) return `${weeks}w ago`;
    return formatDate(ts);
  };

  // Next step prompt based on status
  const getNextStep = (): { label: string; hint: string } | null => {
    switch (job.paymentStatus) {
      case 'unpaid':
      case 'requested':
      case 'accepted':
        return hasOfficialQuote
          ? { label: 'Ready to invoice', hint: 'Send the invoice to get paid' }
          : { label: 'New job', hint: 'Create an invoice to send to the customer' };
      case 'invoiced': return { label: 'Awaiting payment', hint: 'Invoice sent — follow up if no response' };
      default: return null;
    }
  };
  const nextStep = getNextStep();

  // Pipeline steps — the journey to getting paid.
  // Simplified 3-step flow: the electrician creates the invoice directly from
  // the estimate (no separate "send quote" step). Invoice = the bill.
  const PIPELINE_STEPS = [
    { key: 'estimate', label: 'Estimate' },
    { key: 'invoiced', label: 'Invoiced' },
    { key: 'paid', label: 'Paid' },
  ];

  const getPipelineIndex = (): number => {
    if (['paid', 'released', 'captured'].includes(job.paymentStatus)) return 2;
    if (job.paymentStatus === 'invoiced') return 1;
    return 0;
  };
  const currentStepIndex = getPipelineIndex();

  // Notes are stored as a single string in the Quote.notes field. Each
  // individual note is separated by the \u241E (ASCII Record Separator)
  // control character so we can roundtrip an array without a schema change.
  // Legacy notes (no delimiter) are treated as a single note.
  const NOTE_DELIM = '\u241E';
  const notesArray = useMemo<string[]>(() => {
    const raw = activeQuote.notes || '';
    if (!raw.trim()) return [];
    return raw.split(NOTE_DELIM).map((n) => n.trim()).filter((n) => n.length > 0);
  }, [activeQuote.notes]);

  const notesTarget: 'quote' | 'officialQuote' = job.officialQuote ? 'officialQuote' : 'quote';

  // Commit a new notes array to local state AND persist to Supabase.
  const commitNotes = useCallback(
    async (nextNotes: string[]) => {
      const joined = nextNotes.join(NOTE_DELIM);
      // Update local state immediately for responsiveness.
      setJob((prev) => {
        if (!prev) return prev;
        if (prev.officialQuote) {
          return { ...prev, officialQuote: { ...prev.officialQuote, notes: joined } };
        }
        return { ...prev, quote: { ...prev.quote, notes: joined } };
      });
      // Persist in the background.
      await updateJobNotes(job.id, joined, notesTarget);
    },
    [job.id, notesTarget],
  );

  // Scroll the notes input into view after the keyboard animation.
  const scrollToNotesInput = useCallback(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 280);
  }, []);

  // Add a new note — appends to the array and persists.
  const handleAddNote = useCallback(async () => {
    const trimmed = noteText.trim();
    if (!trimmed) return;
    const next = [...notesArray, trimmed];
    await commitNotes(next);
    setNoteText('');
    setShowAddNote(false);
  }, [noteText, notesArray, commitNotes]);

  // Start editing an existing note.
  const handleStartEditNote = useCallback(
    (index: number) => {
      setEditingNoteIndex(index);
      setEditingNoteText(notesArray[index] ?? '');
      scrollToNotesInput();
    },
    [notesArray, scrollToNotesInput],
  );

  // Save an edit — replaces the note at editingNoteIndex.
  const handleSaveEditNote = useCallback(async () => {
    if (editingNoteIndex === null) return;
    const trimmed = editingNoteText.trim();
    if (!trimmed) return;
    const next = notesArray.map((n, i) => (i === editingNoteIndex ? trimmed : n));
    await commitNotes(next);
    setEditingNoteIndex(null);
    setEditingNoteText('');
  }, [editingNoteIndex, editingNoteText, notesArray, commitNotes]);

  const handleCancelEditNote = useCallback(() => {
    setEditingNoteIndex(null);
    setEditingNoteText('');
  }, []);

  // Delete a note with confirmation.
  const handleDeleteNote = useCallback(
    (index: number) => {
      Alert.alert('Delete Note', 'Remove this note?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const next = notesArray.filter((_, i) => i !== index);
            await commitNotes(next);
            if (editingNoteIndex === index) {
              setEditingNoteIndex(null);
              setEditingNoteText('');
            }
          },
        },
      ]);
    },
    [notesArray, commitNotes, editingNoteIndex],
  );

  // Button logic — simplified. The electrician creates an invoice directly;
  // there's no separate "send quote" or "accept job" step any more. Once the
  // invoice is saved + sent via OfficialQuoteScreen the job moves to
  // 'invoiced' and the floating action button is hidden.
  const showCreateInvoiceButton = !hasOfficialQuote && !['paid', 'released', 'refunded'].includes(job.paymentStatus);
  const showSendInvoiceButton = hasOfficialQuote && !['paid', 'released', 'captured', 'refunded'].includes(job.paymentStatus) && job.invoiceStatus !== 'paid';

  const renderQuoteSection = (quote: Quote, label: string, isOfficial: boolean, sectionKey: string) => {
    const expanded = openSection === sectionKey;

    return (
      <View style={styles.detailsSection}>
        <TouchableOpacity
          style={styles.collapsibleHeader}
          onPress={() => toggleSection(sectionKey)}
          activeOpacity={0.6}
        >
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>{label}</Text>
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.text.tertiary}
          />
        </TouchableOpacity>

        {expanded && (
          <View style={styles.expandedContent}>
            <Text style={styles.jobSummaryCompact}>{quote.job_summary}</Text>

            {quote.line_items.map((item, i) => (
              <View key={i} style={styles.lineItemRow}>
                <Text style={styles.lineItemDesc}>{item.description}</Text>
                <Text style={styles.lineItemCost}>{formatGBP(item.estimated_cost)}</Text>
              </View>
            ))}

            {/* Total — AI estimates show the Min/Max range (matching the hero);
                official invoices show the fixed summed amount. */}
            <View style={styles.lineItemTotal}>
              <Text style={styles.lineItemTotalLabel}>{isOfficial ? 'Total' : 'Estimate'}</Text>
              <Text style={styles.lineItemTotalValue}>
                {isOfficial
                  ? formatGBP(quote.line_items.reduce((sum, item) => sum + item.estimated_cost, 0))
                  : formatGBPRange(quote.total_estimate_low, quote.total_estimate_high)}
              </Text>
            </View>

            {/* SPT-63 \u2014 AI-generated notes are noise for the electrician
                (they already know the scope). Kept on QuoteReviewScreen
                where they help customers understand the estimate. */}
          </View>
        )}
      </View>
    );
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      {/* Header */}
      <ScreenHeader
        title={job.quote.customer_name || 'Job Details'}
        onBack={() => navigation.goBack()}
        rightAction={
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerActionBtn}
              activeOpacity={0.6}
              onPress={() => {
                const phone = job.customerPhone;
                if (!phone) {
                  Alert.alert('No Phone Number', 'No phone number is available for this customer.');
                  return;
                }
                Linking.openURL(`sms:${phone}`);
              }}
            >
              <Ionicons name="chatbubble-ellipses" size={16} color={colors.text.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerActionBtn}
              activeOpacity={0.6}
              onPress={() => {
                const phone = job.customerPhone;
                if (phone) {
                  Alert.alert('Call Customer', phone, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Call', onPress: () => Linking.openURL(`tel:${phone}`) },
                  ]);
                } else {
                  Alert.alert('No Phone', 'No phone number available.');
                }
              }}
            >
              <Ionicons name="call" size={16} color={colors.text.primary} />
            </TouchableOpacity>
            {/* SPT-95 — iOS-native UIMenu via @react-native-menu/menu.
                SPT-41 — "Pass to another electrician" is hidden once the
                job has been referred or invoice is paid (edge fn is the
                authoritative guard; this is just the UX hint).
                SPT-216 — wrapper view dismisses any active keyboard
                (e.g. Notes input) before the native menu opens. */}
            <View
              onStartShouldSetResponder={() => {
                Keyboard.dismiss();
                return false;
              }}
            >
            <MenuView
              title="Actions"
              onPressAction={({ nativeEvent }) => {
                switch (nativeEvent.event) {
                  case 'edit_invoice':
                    navigation.navigate('OfficialQuote', { job });
                    break;
                  // SPT-227 — edit_customer removed; the invoice sheet
                  // is the single place to update customer details.
                  case 'refer':
                    navigation.navigate('ReferJob', {
                      jobId: job.id,
                      jobSummary: job.quote.job_summary,
                      customerName: job.quote.customer_name,
                    });
                    break;
                  case 'download': {
                    const q = job.officialQuote ?? job.quote;
                    generateInvoicePdf({
                      electricianName: electrician?.business_name ?? 'Electrician',
                      electricianPhone: electrician?.phone ?? undefined,
                      electricianEmail: user?.email ?? undefined,
                      // SPT-235 — invoice_logo_url, separate from profile avatar (logo_url).
                      companyLogoUrl: (electrician as any)?.invoice_logo_url ?? undefined,
                      customerName: q.customer_name,
                      customerAddress: q.customer_address ?? undefined,
                      jobSummary: q.job_summary,
                      lineItems: q.line_items,
                      materials: q.materials,
                      totalAmount: job.invoiceAmount ?? q.total_estimate_high,
                      invoiceDate: job.invoiceSentAt
                        ? new Date(job.invoiceSentAt).toISOString()
                        : new Date().toISOString(),
                      jobId: job.id,
                      notes: q.notes ?? undefined,
                    });
                    break;
                  }
                  case 'delete':
                    Alert.alert('Delete Job', 'Are you sure?', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => {
                          deleteJob(job.id, user?.id).then(() => navigation.goBack());
                        },
                      },
                    ]);
                    break;
                }
              }}
              actions={[
                ...(job.invoiceStatus !== 'paid'
                  ? [{
                      id: 'edit_invoice',
                      title: job.officialQuote ? 'Edit invoice' : 'Build / edit invoice',
                      image: Platform.select({ ios: 'doc.text', android: 'ic_menu_edit' }),
                    }]
                  : []),
                // SPT-227 — 'Edit customer details' removed. Customer
                // name / email / phone / address are edited inside the
                // invoice sheet alongside the rest of the invoice form.
                ...(job.invoiceStatus !== 'paid' && !job.referredBy
                  ? [{
                      id: 'refer',
                      title: 'Pass to another electrician',
                      image: Platform.select({ ios: 'paperplane', android: 'ic_menu_send' }),
                    }]
                  : []),
                ...(job.invoiceAmount != null
                  ? [{
                      id: 'download',
                      title: 'Download Invoice PDF',
                      image: Platform.select({ ios: 'square.and.arrow.down', android: 'ic_menu_save' }),
                    }]
                  : []),
                {
                  id: 'delete',
                  title: 'Delete Job',
                  attributes: { destructive: true },
                  image: Platform.select({ ios: 'trash', android: 'ic_menu_delete' }),
                },
              ]}
              shouldOpenOnLongPress={false}
            >
              <TouchableOpacity style={styles.headerActionBtn} activeOpacity={0.6}>
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.text.primary} />
              </TouchableOpacity>
            </MenuView>
            </View>
          </View>
        }
      />

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollFlex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* SPT-41 — referral context card. Shown at the top so both sides of
            the relationship see the referral state the moment they open the
            lead. Branches on whether the viewer is the referrer or referee. */}
        {referral && (() => {
          const isReferrer = referral.referrer_id === user?.id;
          const commissionPct = Math.round(referral.referrer_commission_rate * 100);
          const payoutLabel =
            referral.status === 'paid' && referral.payout_amount != null
              ? formatGBP(referral.payout_amount)
              : null;
          return (
            <View style={styles.referralCard}>
              <View style={styles.referralHeaderRow}>
                <Ionicons
                  name={isReferrer ? 'paper-plane' : 'arrow-down-circle'}
                  size={18}
                  color={colors.payment}
                />
                <Text style={styles.referralTitle}>
                  {isReferrer
                    ? `Referred to ${refereeName ?? 'another electrician'}`
                    : `Referred to you by ${referrerName ?? 'an electrician'}`}
                </Text>
              </View>
              {referral.note ? (
                <Text style={styles.referralNote}>"{referral.note}"</Text>
              ) : null}
              <Text style={styles.referralSub}>
                {isReferrer
                  ? payoutLabel
                    ? `You earned ${payoutLabel} (${commissionPct}% of the invoice).`
                    : `You earn ${commissionPct}% when the customer pays.`
                  : `${commissionPct}% of the final invoice goes back to ${referrerName ?? 'them'} after the standard platform commission.`}
              </Text>
            </View>
          );
        })()}

        {/* Pipeline tracker — segmented progress bar matching the EICR form
            fill style. Each completed-or-current step is green, upcoming
            steps are light grey. Current step label shown above the bar. */}
        <View style={styles.pipelineCard}>
          <View style={styles.pipelineLabelRow}>
            <Text style={styles.pipelineCurrentLabel}>
              {PIPELINE_STEPS[currentStepIndex].label}
            </Text>
            <Text style={styles.pipelineCount}>
              {currentStepIndex + 1} / {PIPELINE_STEPS.length}
            </Text>
          </View>
          <View style={styles.pipelineBar}>
            {PIPELINE_STEPS.map((step, i) => {
              const isFilled = i <= currentStepIndex;
              return (
                <View
                  key={step.key}
                  style={[
                    styles.pipelineSegment,
                    isFilled && styles.pipelineSegmentFilled,
                    i === 0 && styles.pipelineSegmentFirst,
                    i === PIPELINE_STEPS.length - 1 && styles.pipelineSegmentLast,
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Hero card — price + summary + contact */}
        <View style={styles.heroCard}>
          {/* Price block — big, centered, commanding.
              Priority (SPT-22): invoice amount → official quote total →
              AI estimate range. */}
          <View style={styles.priceBlock}>
            {/* SPT-60 — AI-estimate range renders as a green→amber→red threshold
                bar; invoice amount and official-quote total stay as plain text
                since they are fixed single numbers, not ranges. */}
            {job.invoiceAmount != null ? (
              <Text style={styles.heroPrice}>{formatGBP(job.invoiceAmount)}</Text>
            ) : hasOfficialQuote ? (
              <Text style={styles.heroPrice}>{formatGBP(activeQuote.total_estimate_high)}</Text>
            ) : (
              <EstimateRangeBar
                low={job.quote.total_estimate_low}
                high={job.quote.total_estimate_high}
              />
            )}
          </View>

          <View style={styles.heroDivider} />

          {/* SPT-184 — when the customer typed their own description on
              the quote (customer-initiated voice/manual flow), show it
              verbatim in speech marks underneath the price. The
              AI-generated job_summary stays underneath as the
              electrician-facing one-liner. */}
          {activeQuote.customer_description ? (
            <>
              <Text style={styles.heroCustomerQuote}>
                "{activeQuote.customer_description}"
              </Text>
              <View style={styles.heroDivider} />
            </>
          ) : null}

          <Text style={styles.heroSummary}>{activeQuote.job_summary}</Text>

          <View style={styles.heroDivider} />

          {/* Contact + meta as clean rows */}
          {job.quote.customer_address ? (
            <>
              <Text style={styles.heroRowText}>{job.quote.customer_address}</Text>
              <View style={styles.heroRowDivider} />
            </>
          ) : null}
          <Text style={styles.heroRowMeta}>
            {timeAgo(job.createdAt)}  {'\u00B7'}  <Text style={['urgent', 'emergency'].includes(job.quote.urgency ?? '') ? styles.urgencyHot : undefined}>{(job.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (job.quote.urgency ?? 'routine').slice(1)}</Text>  {'\u00B7'}  {job.source === 'live' ? 'Live' : job.source === 'voice' ? 'Voice' : 'Manual'}
          </Text>
          {job.customerPhone && (
            <>
              <View style={styles.heroRowDivider} />
              <TouchableOpacity activeOpacity={0.6} onPress={() => Linking.openURL(`tel:${job.customerPhone}`)}>
                <Text style={styles.heroRowLink}>{job.customerPhone}</Text>
              </TouchableOpacity>
            </>
          )}
          {job.customerEmail && (
            <>
              <View style={styles.heroRowDivider} />
              <TouchableOpacity activeOpacity={0.6} onPress={() => Linking.openURL(`mailto:${job.customerEmail}`)}>
                <Text style={styles.heroRowLink} numberOfLines={1}>{job.customerEmail}</Text>
              </TouchableOpacity>
            </>
          )}

          {/* SPT-103 — compact location map. Sits inline under the email row
              so address + pin live in the same identity block at the top
              of the page. Address row above is rendered subtly, the map
              itself is the primary visual cue.
              SPT-120 — when verified coords are stored on the job,
              LocationMapCard pins directly from them; otherwise it falls
              back to runtime-geocoding the free-text address. */}
          {job.quote.customer_address ? (
            <LocationMapCard
              address={job.quote.customer_address}
              storedLat={job.customerLat}
              storedLng={job.customerLng}
              addressVerified={job.customerAddressVerified}
            />
          ) : null}

          {/* Invoice/payout details if applicable */}
          {job.invoiceAmount != null && (
            <>
              <View style={styles.heroDivider} />
              <View style={styles.heroDetailRow}>
                <Text style={styles.heroDetailLabel}>Invoiced</Text>
                <Text style={styles.heroDetailValue}>{formatGBP(job.invoiceAmount)}</Text>
              </View>
              {job.invoiceStatus === 'paid' && job.commissionAmount != null && (
                <>
                  <View style={styles.heroDetailRow}>
                    <Text style={styles.heroDetailLabel}>
                      {/* SPT-201 pricing pivot — rate is now 2.9% flat;
                          rounding to integer would show '0%'. Use 1dp
                          for sub-5% rates, integer for legacy higher
                          rates so old paid jobs keep their displayed
                          percentage (10%, 12% etc). */}
                      TradePals fees ({(job.commissionRate ?? 0) < 0.05
                        ? `${((job.commissionRate ?? 0) * 100).toFixed(1)}%`
                        : `${Math.round((job.commissionRate ?? 0) * 100)}%`})
                    </Text>
                    <Text style={styles.heroDetailValue}>-{formatGBP(job.commissionAmount)}</Text>
                  </View>
                  <View style={styles.heroDetailRow}>
                    <Text style={styles.summaryPayoutLabel}>Your Payout</Text>
                    <Text style={styles.summaryPayoutValue}>{formatGBP((job.invoiceAmount ?? 0) - job.commissionAmount)}</Text>
                  </View>
                </>
              )}
            </>
          )}
          {job.completedAt && (
            <View style={styles.heroDetailRow}>
              <Text style={styles.heroDetailLabel}>Completed</Text>
              <Text style={styles.heroDetailValue}>{formatDate(job.completedAt)}</Text>
            </View>
          )}
        </View>

        {/* SPT-84 — inline quote calibration. Only surface while the AI
            estimate is still in play (no official quote, no invoice). Once
            the electrician has priced the job, calibration is done by
            construction — they've already told the AI what they charge.
            SPT-256 — final fix: gate on the AI actually having
            participated, signalled by a non-empty conversation array.
            All the AI flows (customer voice / customer manual / live
            session) build a conversation during the exchange. The
            electrician's "+ New Invoice" paths (FAB + Home) create the
            job with `conversation: []` and OfficialQuoteScreen never
            appends to it, so an empty conversation is a reliable
            "electrician wrote this from scratch" signal.

            (quoteStage was tried first but turns out `create_guest_job`
            doesn't persist it — DB column is always NULL, then defaults
            to 'estimate' on load, so the gate always read true.) */}
        {(job.conversation?.length ?? 0) > 0 && !hasOfficialQuote && job.invoiceAmount == null && user?.id && (
          <QuoteCalibrationRow job={job} electricianId={user.id} />
        )}

        {/* Photo thumbnails */}
        {job.customerPhotos && job.customerPhotos.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoRow}
            style={{ marginBottom: spacing.md }}
          >
            {job.customerPhotos.map((uri, i) => (
              <Image key={i} source={{ uri }} style={styles.photoPreview} />
            ))}
          </ScrollView>
        )}

        {/* Collapsible sections in a grouped card */}
        <View style={styles.detailsCard}>
          {/* Invoice line items */}
          {hasOfficialQuote && renderQuoteSection(job.officialQuote!, 'Invoice', true, 'officialQuote')}

          {/* Original AI estimate — only shown when it differs from the final invoice.
              If the electrician accepted the AI's pricing as-is, the two sections
              would otherwise render identical content (noise). */}
          {(!hasOfficialQuote || !quotesAreIdentical(job.officialQuote!, job.quote)) &&
            renderQuoteSection(job.quote, hasOfficialQuote ? 'Original Estimate' : 'Estimate Breakdown', false, 'quoteBreakdown')}

          {/* Payment — the transaction state (amount, status, commission, payout) */}
          <View style={styles.detailsSection}>
            <TouchableOpacity style={styles.collapsibleHeader} onPress={() => toggleSection('payment')} activeOpacity={0.7}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>Payment</Text>
                {job.invoiceStatus !== 'none' && (
                  <View
                    style={[
                      styles.sectionBadge,
                      {
                        backgroundColor:
                          job.invoiceStatus === 'paid'
                            ? colors.statusBg.success
                            : colors.statusBg.info,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sectionBadgeText,
                        {
                          color:
                            job.invoiceStatus === 'paid'
                              ? colors.status.success
                              : colors.payment,
                        },
                      ]}
                    >
                      {job.invoiceStatus === 'paid' ? 'Paid' : 'Sent'}
                    </Text>
                  </View>
                )}
              </View>
              <Ionicons name={openSection === 'payment' ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
            {openSection === 'payment' && (
              <View style={styles.sectionBody}>
                {job.invoiceAmount != null ? (
                  <>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Amount</Text>
                      <Text style={styles.detailValue}>{formatGBP(job.invoiceAmount)}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status</Text>
                      <Text style={[styles.detailValue, { color: job.invoiceStatus === 'paid' ? colors.status.success : colors.payment }]}>
                        {job.invoiceStatus === 'paid' ? 'Paid' : 'Sent'}
                      </Text>
                    </View>
                    {job.invoiceSentAt != null && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Sent</Text>
                        <Text style={styles.detailValue}>{new Date(job.invoiceSentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                      </View>
                    )}
                    {job.invoiceStatus === 'paid' && job.commissionAmount != null && (
                      <>
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>TradePals fees</Text>
                          <Text style={styles.detailValue}>-{formatGBP(job.commissionAmount)}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Your Payout</Text>
                          <Text style={styles.detailValue}>{formatGBP((job.invoiceAmount ?? 0) - job.commissionAmount)}</Text>
                        </View>
                      </>
                    )}
                    <TouchableOpacity
                      style={styles.downloadPdfBtn}
                      activeOpacity={0.7}
                      onPress={() => {
                        const activeQ = job.officialQuote ?? job.quote;
                        generateInvoicePdf({
                          electricianName: electrician?.business_name ?? 'Electrician',
                          // SPT-235 — invoice_logo_url, separate from profile avatar (logo_url).
                          companyLogoUrl: (electrician as any)?.invoice_logo_url ?? undefined,
                          customerName: activeQ.customer_name,
                          jobSummary: activeQ.job_summary,
                          lineItems: activeQ.line_items,
                          totalAmount: job.invoiceAmount ?? activeQ.total_estimate_high,
                          invoiceDate: job.invoiceSentAt
                            ? new Date(job.invoiceSentAt).toISOString()
                            : new Date().toISOString(),
                          jobId: job.id,
                        });
                      }}
                    >
                      <Text style={styles.downloadPdfText}>Download PDF</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={styles.emptyDetail}>No payment yet — send the invoice to get paid.</Text>
                )}
              </View>
            )}
          </View>

          {/* SPT-86 — Activity timeline. Stripe-style chronological log of
              every lifecycle event the system recorded for this job. */}
          <View style={styles.detailsSection}>
            <TouchableOpacity style={styles.collapsibleHeader} onPress={() => toggleSection('activity')} activeOpacity={0.7}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>Activity</Text>
                {jobEvents.length > 0 && (
                  <View style={styles.notesCountBadge}>
                    <Text style={styles.notesCountText}>{jobEvents.length}</Text>
                  </View>
                )}
              </View>
              <Ionicons
                name={openSection === 'activity' ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.text.tertiary}
              />
            </TouchableOpacity>
            {openSection === 'activity' && (
              <View style={styles.sectionBody}>
                <ActivityTimeline events={jobEvents} />
              </View>
            )}
          </View>

          {/* Notes — multi-note list, each entry is its own editable card */}
          <View style={styles.detailsSection}>
            <TouchableOpacity style={styles.collapsibleHeader} onPress={() => toggleSection('notes')} activeOpacity={0.7}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>Notes</Text>
                {notesArray.length > 0 && (
                  <View style={styles.notesCountBadge}>
                    <Text style={styles.notesCountText}>{notesArray.length}</Text>
                  </View>
                )}
              </View>
              <Ionicons name={openSection === 'notes' ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
            {openSection === 'notes' && (
              <View style={styles.sectionBody}>
                {notesArray.length === 0 && !showAddNote && (
                  <Text style={styles.emptyDetail}>No notes yet.</Text>
                )}

                {/* Each existing note as its own card */}
                {notesArray.map((note, i) => (
                  <View key={i} style={styles.noteCard}>
                    {editingNoteIndex === i ? (
                      <View style={styles.addNoteContainer}>
                        <TextInput
                          style={styles.addNoteInput}
                          value={editingNoteText}
                          onChangeText={setEditingNoteText}
                          multiline
                          autoFocus
                          onFocus={scrollToNotesInput}
                          placeholderTextColor={colors.text.tertiary}
                        />
                        <View style={styles.addNoteActions}>
                          <TouchableOpacity onPress={handleCancelEditNote} activeOpacity={0.6}>
                            <Text style={styles.addNoteCancelText}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.addNoteSaveBtn, !editingNoteText.trim() && { opacity: 0.4 }]}
                            onPress={handleSaveEditNote}
                            activeOpacity={0.6}
                            disabled={!editingNoteText.trim()}
                          >
                            <Text style={styles.addNoteSaveText}>Save</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.noteCardText}>{note}</Text>
                        <View style={styles.noteCardActions}>
                          <TouchableOpacity
                            onPress={() => handleStartEditNote(i)}
                            activeOpacity={0.6}
                            style={styles.noteCardActionBtn}
                            hitSlop={8}
                          >
                            <Ionicons name="pencil" size={14} color={colors.text.tertiary} />
                            <Text style={styles.noteCardActionText}>Edit</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDeleteNote(i)}
                            activeOpacity={0.6}
                            style={styles.noteCardActionBtn}
                            hitSlop={8}
                          >
                            <Ionicons name="trash-outline" size={14} color={colors.status.error} />
                            <Text style={[styles.noteCardActionText, { color: colors.status.error }]}>Delete</Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>
                ))}

                {/* New note input or Add button */}
                {showAddNote ? (
                  <View style={styles.addNoteContainer}>
                    <TextInput
                      style={styles.addNoteInput}
                      placeholder="e.g. Customer home after 3pm, access via side gate"
                      placeholderTextColor={colors.text.tertiary}
                      value={noteText}
                      onChangeText={setNoteText}
                      multiline
                      autoFocus
                      onFocus={scrollToNotesInput}
                    />
                    <View style={styles.addNoteActions}>
                      <TouchableOpacity onPress={() => { setShowAddNote(false); setNoteText(''); }} activeOpacity={0.6}>
                        <Text style={styles.addNoteCancelText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.addNoteSaveBtn, !noteText.trim() && { opacity: 0.4 }]}
                        onPress={handleAddNote}
                        activeOpacity={0.6}
                        disabled={!noteText.trim()}
                      >
                        <Text style={styles.addNoteSaveText}>Save</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : editingNoteIndex === null ? (
                  <TouchableOpacity
                    style={styles.addNoteBtn}
                    onPress={() => { setShowAddNote(true); scrollToNotesInput(); }}
                    activeOpacity={0.6}
                  >
                    <Text style={styles.addNoteBtnText}>Add note</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>

          {/* Certificates — linked certs for this job */}
          {linkedCerts.length > 0 && (
            <View style={styles.detailsSection}>
              <TouchableOpacity style={styles.collapsibleHeader} onPress={() => toggleSection('certificates')} activeOpacity={0.7}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>Certificates</Text>
                  <View style={styles.notesCountBadge}>
                    <Text style={styles.notesCountText}>{linkedCerts.length}</Text>
                  </View>
                </View>
                <Ionicons name={openSection === 'certificates' ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.tertiary} />
              </TouchableOpacity>
              {openSection === 'certificates' && (
                <View style={styles.sectionBody}>
                  {linkedCerts.map((cert) => {
                    const certType = CERTIFICATE_TYPE_INFO[cert.certificateType ?? 'eicr'];
                    const dateStr = new Date(cert.createdAt).toLocaleDateString('en-GB', {
                      day: 'numeric', month: 'short', year: 'numeric',
                    });
                    return (
                      <TouchableOpacity
                        key={cert.id}
                        style={styles.certRow}
                        onPress={() => navigation.navigate('Certs', {
                          screen: 'EICRSectionHub',
                          params: { certificate: cert, certificateType: cert.certificateType ?? 'eicr' },
                        })}
                        activeOpacity={0.6}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.certRowTitle}>{certType.shortLabel}</Text>
                          <Text style={styles.certRowSub}>
                            {cert.installationAddress || cert.clientName || 'No address'} · {dateStr}
                          </Text>
                        </View>
                        <View style={[
                          styles.certStatusPill,
                          { backgroundColor: cert.status === 'completed' ? colors.statusBg.success : colors.statusBg.warning },
                        ]}>
                          <Text style={[
                            styles.certStatusText,
                            { color: cert.status === 'completed' ? colors.status.success : colors.status.warning },
                          ]}>
                            {cert.status === 'completed' ? 'Complete' : 'In Progress'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

        </View>

        {/* SPT-230 - Spacer reserves room for the absolute-positioned
            floating CTA. When the keyboard is up the CTA lifts by
            keyboardHeight (it's still position:absolute) so the spacer
            must GROW by keyboardHeight to let the last input scroll
            above the lifted bar. Auto-adjust was removed in this commit
            because it was double-counting against this manual padding. */}
        <View style={{ height: keyboardUp ? keyboardHeight + 100 : 100 }} />
      </ScrollView>

      {/* Floating action button */}
      {showCreateInvoiceButton && (
        <View
          style={[
            styles.floatingCard,
            keyboardUp && { bottom: keyboardHeight, paddingBottom: spacing.sm },
          ]}
        >
          <Button title="Create Invoice" size="lg" variant="payment" onPress={handleCreateInvoice} fullWidth />
        </View>
      )}
      {showSendInvoiceButton && (
        <View
          style={[
            styles.floatingCard,
            keyboardUp && { bottom: keyboardHeight, paddingBottom: spacing.sm },
          ]}
        >
          <Button title={job.invoiceStatus === 'none' ? 'Send Invoice' : 'Resend Invoice'} size="lg" variant="payment" fullWidth onPress={handleSendInvoice} />
        </View>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  notFoundIconContainer: {
    width: 80,
    height: 80,
    borderRadius: radii.pill,
    backgroundColor: colors.statusBg.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  notFoundTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  notFoundMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: layout.sectionGap,
    lineHeight: 24,
  },

  // SPT-41 — referral context card shown at the top of referred jobs.
  referralCard: {
    backgroundColor: colors.statusBg.info,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.statusBg.info,
  },
  referralHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  referralTitle: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
  },
  referralNote: {
    ...typography.bodySm,
    color: colors.text.secondary,
    fontStyle: 'italic',
    marginBottom: spacing.xs,
    lineHeight: 20,
  },
  referralSub: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 18,
  },

  // Pipeline tracker — segmented bar matching EICR form fill style
  pipelineCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    minHeight: 60,
    ...shadows.sm,
  },
  pipelineLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  pipelineCurrentLabel: {
    ...typography.bodySm,
    color: colors.text.primary,
    fontWeight: '500',
  },
  pipelineCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  pipelineBar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
  },
  pipelineSegment: {
    flex: 1,
    backgroundColor: colors.border.light,
    borderRadius: 1,
  },
  pipelineSegmentFilled: {
    backgroundColor: colors.status.success,
  },
  pipelineSegmentFirst: {
    borderTopLeftRadius: radii.xs,
    borderBottomLeftRadius: radii.xs,
  },
  pipelineSegmentLast: {
    borderTopRightRadius: radii.xs,
    borderBottomRightRadius: radii.xs,
  },

  headerActions: {
    flexDirection: 'row',
    // SPT-223 follow-up - tightened gap (sm -> xs) so the trio of
    // header buttons takes less horizontal space and the centred title
    // sits closer to dead-centre.
    gap: spacing.xs,
  },
  // SPT-223 follow-up - shrunk from 40 to 34 to match the new IconButton
  // baseline (the chat / phone / ellipsis trio was crowding the title).
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },

  // Scroll
  scrollFlex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },

  // Hero card — combined header + price
  heroCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  // Hero row styles
  heroRowText: {
    // SPT-103 — softened to secondary so the inline map below carries the
    // visual weight and the address reads as supporting context.
    ...typography.bodySm,
    color: colors.text.secondary,
    paddingVertical: 4,
  },
  heroRowMeta: {
    ...typography.bodySm,
    color: colors.text.secondary,
    paddingVertical: 4,
  },
  urgencyHot: {
    color: colors.status.error,
    fontWeight: '500',
  },
  heroRowLink: {
    ...typography.bodySm,
    color: colors.text.link,
    paddingVertical: 4,
  },
  heroRowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: 2,
  },
  priceBlock: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    minHeight: 60,
    justifyContent: 'center',
  },
  heroPrice: {
    fontSize: 34,
    fontWeight: '500',
    letterSpacing: -1,
    color: colors.text.primary,
    textAlign: 'center',
  },
  heroSummary: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginTop: spacing.sm,
  },
  heroCustomerQuote: {
    ...typography.body,
    color: colors.text.primary,
    fontStyle: 'italic',
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  heroDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: spacing.md,
  },
  heroDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  heroDetailLabel: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  heroDetailValue: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  summaryPayoutLabel: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  summaryPayoutValue: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.text.secondary,
  },

  // Details grouped card
  detailsCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  detailsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  // SPT-103 — compact inline map under the email row in the hero card.
  // No border / no header / fixed 100px height — the address row above
  // and the discrete caption below together carry the location info.
  mapInline: {
    marginTop: spacing.sm,
  },
  mapInlineView: {
    width: '100%',
    height: 100,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  mapInlinePlaceholder: {
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapCaptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 6,
    paddingHorizontal: 2,
  },
  mapCaption: {
    ...typography.caption,
    color: colors.text.tertiary,
    flex: 1,
  },
  // SPT-103 follow-up — "Get directions" hint sits at the right of the
  // caption row in payment blue so it reads as a tappable affordance.
  mapCaptionHint: {
    ...typography.caption,
    color: colors.payment,
    fontWeight: '500',
  },
  // Floating directions badge anchored top-right of the map. The dark
  // pill keeps it readable on top of the road colours of the map tiles.
  directionsBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.payment,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.button,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  sectionBadge: {
    backgroundColor: colors.statusBg.info,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  sectionBadgeText: {
    ...typography.captionBold,
    color: colors.payment,
    fontSize: 10,
  },
  sectionCount: {
    backgroundColor: colors.bg.input,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCountText: {
    ...typography.captionBold,
    color: colors.text.secondary,
    fontSize: 11,
  },
  sectionBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs + 1,
  },
  detailLabel: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  detailValue: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  emptyDetail: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    fontStyle: 'italic',
  },
  photoThumb: {
    width: 80,
    height: 80,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
  },

  // Sections
  sectionTitle: {
    ...typography.overline,
    color: colors.text.primary,
    marginBottom: 0,
  },
  jobSummaryCompact: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  expandedContent: {
    paddingBottom: spacing.md,
  },
  lineItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  lineItemDesc: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
    lineHeight: 20,
  },
  lineItemCost: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 14,
  },
  // SPT-115 — total row: drop the grey banner background and shrink the
  // value from h3 (18) to a 14px semibold so the Min–Max range reads as
  // a quiet summary line rather than a chunky banner.
  lineItemTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  lineItemTotalLabel: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  lineItemTotalValue: {
    ...typography.label,
    fontSize: 14,
    color: colors.text.primary,
    letterSpacing: -0.2,
  },

  // Status pill
  statusPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  statusPillText: {
    ...typography.labelSm,
    fontSize: 12,
  },

  // Collapsible section header — used by all collapsible sections on
  // the details card (Invoice, Original Estimate, Payment, Notes).
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  // Floating card
  floatingCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  // SPT-56 — keyboard-up collapses the home-indicator pad on the floating bar.
  floatingCardKeyboard: {
    paddingBottom: spacing.sm,
  },

  downloadPdfBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 10,
    marginTop: 12,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.card,
  },
  downloadPdfText: {
    ...typography.label,
    color: colors.accent,
    marginLeft: 6,
    fontWeight: '600' as const,
  },

  // Certificates section
  certRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  certRowTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  certRowSub: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  certStatusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  certStatusText: {
    ...typography.captionBold,
    fontSize: 10,
  },

  // Contact chips
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  contactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg.input,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  contactChipText: {
    ...typography.caption,
    color: colors.text.secondary,
    maxWidth: 180,
  },

  // Inline photo previews
  photoRow: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
  },
  photoPreview: {
    width: 72,
    height: 72,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
  },

  // Next step prompt
  nextStepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.statusBg.info,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  nextStepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.status.info,
  },
  nextStepLabel: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 14,
  },
  nextStepHint: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 1,
  },

  // Activity timeline
  timelineCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  timelineSectionTitle: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 40,
  },
  timelineIconCol: {
    width: 28,
    alignItems: 'center',
  },
  timelineIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 1.5,
    flex: 1,
    backgroundColor: colors.border.light,
    marginVertical: 2,
  },
  timelineContent: {
    flex: 1,
    marginLeft: spacing.sm,
    paddingBottom: spacing.md,
  },
  timelineLabel: {
    ...typography.bodySm,
    color: colors.text.primary,
  },
  timelineTime: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 1,
  },

  // Add note
  addNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
  },
  addNoteBtnText: {
    ...typography.captionBold,
    color: colors.accent,
  },
  addNoteContainer: {
    marginTop: spacing.sm,
  },
  addNoteInput: {
    ...typography.bodySm,
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  addNoteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.sm,
    alignItems: 'center',
  },
  addNoteCancelText: {
    ...typography.captionBold,
    color: colors.text.tertiary,
  },
  addNoteSaveBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.md,
  },
  addNoteSaveText: {
    ...typography.captionBold,
    color: colors.white,
  },

  // Multi-note cards
  noteCard: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  noteCardText: {
    ...typography.bodySm,
    color: colors.text.primary,
    lineHeight: 20,
  },
  noteCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  noteCardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteCardActionText: {
    ...typography.captionBold,
    color: colors.text.tertiary,
  },
  notesCountBadge: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginLeft: spacing.xs,
  },
  notesCountText: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontSize: 11,
  },

  // Floating hint
  floatingHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});
