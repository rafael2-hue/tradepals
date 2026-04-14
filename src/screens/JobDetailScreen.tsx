import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Share,
  Linking,
  ScrollView,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ScreenHeader, Button, Divider } from '../components/ui';
// PartCard removed — no supplier APIs connected yet
import { Job, QuoteStage } from '../types/job';
import { Quote } from '../types/quote';
import { useAuth } from '../contexts/AuthContext';
import { updateJobPaymentStatus, deleteJob, updateJobNotes } from '../lib/storage';
import { sendInvoice } from '../lib/stripe';
import { sendPushNotification } from '../lib/notifications';
import { generateInvoicePdf, sendInvoiceViaEmail, sendInvoiceViaSMS } from '../lib/invoice-pdf';
import { getSubscriptionStatus, hasFeatureAccess, getFeatureUpgradeInfo, Feature, SubscriptionTier } from '../lib/subscription';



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

const statusLabel: Record<string, { label: string; color: string; bg: string }> = {
  unpaid: { label: 'Estimate Sent', color: colors.text.tertiary, bg: colors.bg.input },
  requested: { label: 'Requested', color: colors.status.info, bg: colors.statusBg.info },
  accepted: { label: 'Accepted', color: colors.status.success, bg: colors.statusBg.success },
  invoiced: { label: 'Invoice Sent', color: colors.status.warning, bg: colors.statusBg.warning },
  paid: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
  held: { label: 'On Hold', color: colors.status.info, bg: colors.statusBg.info },
  captured: { label: 'Paid', color: colors.status.success, bg: colors.statusBg.success },
  released: { label: 'Completed', color: colors.status.success, bg: colors.statusBg.success },
  refunded: { label: 'Refunded', color: colors.status.error, bg: colors.statusBg.error },
};

export default function JobDetailScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { user, aiTraining, electrician } = useAuth();
  const passedJob: Job | undefined = route.params?.job;
  const [job, setJob] = useState<Job | null>(passedJob ?? null);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const toggleSection = (key: string) => setOpenSection(openSection === key ? null : key);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [invoiceSending, setInvoiceSending] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [showAddNote, setShowAddNote] = useState(false);
  // Index of the note currently being edited (null = not editing).
  const [editingNoteIndex, setEditingNoteIndex] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [userTier, setUserTier] = useState<SubscriptionTier>('free');

  // ScrollView ref so we can scroll to the notes input when the keyboard opens.
  const scrollViewRef = useRef<ScrollView>(null);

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

  const ps = statusLabel[job.paymentStatus] || statusLabel.unpaid;
  const hasOfficialQuote = !!job.officialQuote;
  const activeQuote: Quote = job.officialQuote ?? job.quote;

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleCreateInvoice = () => {
    if (!requireFeature('official_quotes')) return;
    navigation.navigate('OfficialQuote', { job });
  };

  const handleSendInvoice = async () => {
    if (!requireFeature('invoicing')) return;
    if (!invoiceAmount || !user?.id) return;
    const amount = parseFloat(invoiceAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid invoice amount.');
      return;
    }
    setInvoiceSending(true);

    const q = job.officialQuote ?? job.quote;

    // Try to create a Stripe Checkout session for the "Pay online" button.
    // If this fails, we still proceed with the invoice — the customer can
    // pay by bank transfer, card reader, or cash in person. We don't block
    // the electrician on Stripe availability.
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
      // Paymenturl stays undefined — invoice still goes out without a pay button.
    }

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
    setInvoiceModalVisible(false);
    setInvoiceSending(false);

    // Offer to send via email/SMS. Payment link is optional — sendInvoiceVia*
    // functions handle an undefined paymentUrl gracefully.
    const buttons: any[] = [];
    if (job.customerEmail) {
      buttons.push({
        text: 'Send via Email',
        onPress: () => sendInvoiceViaEmail({
          recipientEmail: job.customerEmail!,
          electricianName: electrician?.business_name ?? 'Electrician',
          electricianPhone: electrician?.phone ?? undefined,
          customerName: q.customer_name,
          jobSummary: q.job_summary,
          lineItems: q.line_items,
          totalAmount: amount,
          jobId: job.id,
          paymentUrl,
        }),
      });
    }
    if (job.customerPhone) {
      buttons.push({
        text: 'Send via SMS',
        onPress: () => sendInvoiceViaSMS({
          phone: job.customerPhone!,
          electricianName: electrician?.business_name ?? 'Electrician',
          customerName: q.customer_name,
          totalAmount: amount,
          jobSummary: q.job_summary,
          paymentUrl,
        }),
      });
    }
    buttons.push({ text: 'Done', style: 'cancel' as const });

    const message = paymentUrl
      ? `\u00A3${amount.toLocaleString()} invoice ready with payment link.\nHow would you like to send it?`
      : `\u00A3${amount.toLocaleString()} invoice ready. Online payment link unavailable right now — the customer can pay by bank transfer or in person.\nHow would you like to send it?`;

    Alert.alert('Invoice Created', message, buttons);
  };

  const handleRemindCustomer = () => {
    if (!job.customerPhone && !job.customerEmail) {
      Alert.alert('No Contact Info', 'No phone number or email is available for this customer.');
      return;
    }
    navigation.navigate('Reminder', { job });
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
  // invoice is saved + sent via OfficialQuoteScreen, the job moves to
  // 'invoiced' and the Remind Customer button takes over.
  const showCreateInvoiceButton = !hasOfficialQuote && !['paid', 'released', 'refunded'].includes(job.paymentStatus);
  const showSendInvoiceButton = hasOfficialQuote && job.invoiceStatus === 'none' && !['paid', 'released', 'captured', 'refunded'].includes(job.paymentStatus);
  const showRemindButton = job.paymentStatus === 'invoiced';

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
            <Ionicons name={isOfficial ? 'receipt-outline' : 'calculator-outline'} size={16} color={colors.accent} />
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
                <Text style={styles.lineItemCost}>{'\u00A3'}{item.estimated_cost.toLocaleString()}</Text>
              </View>
            ))}

            {/* Total */}
            <View style={styles.lineItemTotal}>
              <Text style={styles.lineItemTotalLabel}>Total</Text>
              <Text style={styles.lineItemTotalValue}>
                {'\u00A3'}{quote.line_items.reduce((sum, item) => sum + item.estimated_cost, 0).toLocaleString()}
              </Text>
            </View>

            {quote.notes ? (
              <View style={styles.notesContainer}>
                {quote.notes
                  .split(/(?:\.\s+)/)
                  .filter((s: string) => s.trim().length > 0)
                  .map((point: string, idx: number) => (
                    <View key={idx} style={styles.notesBulletRow}>
                      <Text style={styles.notesBullet}>{'\u2022'}</Text>
                      <Text style={styles.notesBulletText}>
                        {point.trim().replace(/\.$/, '')}
                      </Text>
                    </View>
                  ))}
              </View>
            ) : null}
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
              <Ionicons name="chatbubble-ellipses" size={20} color={colors.text.primary} />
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
              <Ionicons name="call" size={20} color={colors.text.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerActionBtn}
              activeOpacity={0.6}
              onPress={() => {
                const options = [
                  ...(job.invoiceAmount != null ? [{ text: 'Download Invoice PDF', onPress: () => { const q = job.officialQuote ?? job.quote; generateInvoicePdf({ electricianName: electrician?.business_name ?? 'Electrician', electricianPhone: electrician?.phone ?? undefined, electricianEmail: user?.email ?? undefined, customerName: q.customer_name, customerAddress: q.customer_address ?? undefined, jobSummary: q.job_summary, lineItems: q.line_items, materials: q.materials, totalAmount: job.invoiceAmount ?? q.total_estimate_high, invoiceDate: job.invoiceSentAt ? new Date(job.invoiceSentAt).toISOString() : new Date().toISOString(), jobId: job.id, notes: q.notes ?? undefined }); } }] : []),
                  { text: 'Delete Job', style: 'destructive' as const, onPress: () => Alert.alert('Delete Job', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { deleteJob(job.id, user?.id).then(() => navigation.goBack()); } }]) },
                  { text: 'Cancel', style: 'cancel' as const },
                ];
                Alert.alert('Actions', undefined, options);
              }}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.text.primary} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollFlex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
        {/* Pipeline tracker */}
        <View style={styles.pipelineCard}>
          {PIPELINE_STEPS.map((step, i) => {
            const isActive = i <= currentStepIndex;
            const isCurrent = i === currentStepIndex;
            return (
              <React.Fragment key={step.key}>
                {i > 0 && (
                  <View style={[styles.pipelineLine, isActive && styles.pipelineLineActive]} />
                )}
                <View style={styles.pipelineStep}>
                  <View style={[
                    styles.pipelineDot,
                    isActive && styles.pipelineDotActive,
                    isCurrent && styles.pipelineDotCurrent,
                  ]}>
                    {isActive && <Ionicons name="checkmark" size={10} color={colors.white} />}
                  </View>
                  <Text style={[
                    styles.pipelineLabel,
                    isActive && styles.pipelineLabelActive,
                    isCurrent && styles.pipelineLabelCurrent,
                  ]}>{step.label}</Text>
                </View>
              </React.Fragment>
            );
          })}
        </View>

        {/* Hero card — price + summary + contact */}
        <View style={styles.heroCard}>
          {/* Price block — big, centered, commanding */}
          <View style={styles.priceBlock}>
            <Text style={styles.heroPrice}>
              {hasOfficialQuote
                ? `\u00A3${activeQuote.total_estimate_high.toLocaleString()}`
                : `\u00A3${job.quote.total_estimate_low.toLocaleString()} \u2013 \u00A3${job.quote.total_estimate_high.toLocaleString()}`}
            </Text>
          </View>

          <View style={styles.heroDivider} />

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
            {timeAgo(job.createdAt)}  {'\u00B7'}  {(job.quote.urgency ?? 'routine').charAt(0).toUpperCase() + (job.quote.urgency ?? 'routine').slice(1)}  {'\u00B7'}  {job.source === 'live' ? 'Live' : job.source === 'voice' ? 'Voice' : 'Manual'}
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

          {/* Invoice/payout details if applicable */}
          {job.invoiceAmount != null && (
            <>
              <View style={styles.heroDivider} />
              <View style={styles.heroDetailRow}>
                <Text style={styles.heroDetailLabel}>Invoiced</Text>
                <Text style={styles.heroDetailValue}>{'\u00A3'}{job.invoiceAmount.toLocaleString()}</Text>
              </View>
              {job.invoiceStatus === 'paid' && job.commissionAmount != null && (
                <>
                  <View style={styles.heroDetailRow}>
                    <Text style={styles.heroDetailLabel}>Commission ({Math.round((job.commissionRate ?? 0) * 100)}%)</Text>
                    <Text style={[styles.heroDetailValue, { color: colors.text.tertiary }]}>-{'\u00A3'}{job.commissionAmount.toLocaleString()}</Text>
                  </View>
                  <View style={styles.heroDetailRow}>
                    <Text style={styles.summaryPayoutLabel}>Your Payout</Text>
                    <Text style={styles.summaryPayoutValue}>{'\u00A3'}{((job.invoiceAmount ?? 0) - job.commissionAmount).toLocaleString()}</Text>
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
                <Ionicons name="card-outline" size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Payment</Text>
                {job.invoiceStatus !== 'none' && (
                  <View style={styles.sectionBadge}>
                    <Text style={styles.sectionBadgeText}>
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
                      <Text style={styles.detailValue}>{'\u00A3'}{job.invoiceAmount.toLocaleString()}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status</Text>
                      <Text style={[styles.detailValue, { color: job.invoiceStatus === 'paid' ? colors.status.success : colors.accent }]}>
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
                          <Text style={styles.detailLabel}>Commission</Text>
                          <Text style={[styles.detailValue, { color: colors.text.tertiary }]}>-{'\u00A3'}{job.commissionAmount.toLocaleString()}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <Text style={[styles.detailLabel, { fontWeight: '600' }]}>Your Payout</Text>
                          <Text style={[styles.detailValue, { color: colors.status.success, fontWeight: '600' }]}>{'\u00A3'}{((job.invoiceAmount ?? 0) - job.commissionAmount).toLocaleString()}</Text>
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
                      <Ionicons name="download-outline" size={16} color={colors.accent} />
                      <Text style={styles.downloadPdfText}>Download PDF</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <Text style={styles.emptyDetail}>No payment yet — send the invoice to get paid.</Text>
                )}
              </View>
            )}
          </View>

          {/* Notes — multi-note list, each entry is its own editable card */}
          <View style={styles.detailsSection}>
            <TouchableOpacity style={styles.collapsibleHeader} onPress={() => toggleSection('notes')} activeOpacity={0.7}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="document-text-outline" size={16} color={colors.accent} />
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
                    <Ionicons name="add" size={16} color={colors.accent} />
                    <Text style={styles.addNoteBtnText}>Add note</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>

        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating action button */}
      {showCreateInvoiceButton && (
        <View style={styles.floatingCard}>
          <Button title="Create Invoice" size="lg" onPress={handleCreateInvoice} fullWidth />
        </View>
      )}
      {showSendInvoiceButton && (
        <View style={styles.floatingCard}>
          <Button
            title="Send Invoice"
            size="lg"
            fullWidth
            onPress={() => {
              const defaultAmount = job.officialQuote?.total_estimate_high ?? job.quote.total_estimate_high;
              setInvoiceAmount(defaultAmount ? defaultAmount.toString() : '');
              setInvoiceModalVisible(true);
            }}
          />
        </View>
      )}
      {showRemindButton && (
        <View style={styles.floatingCard}>
          <Button title="Remind Customer" size="lg" onPress={handleRemindCustomer} fullWidth />
        </View>
      )}

      {/* Invoice Modal */}
      <Modal
        visible={invoiceModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setInvoiceModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <Text style={styles.modalTitle}>Send Invoice</Text>
              <Text style={styles.modalHint}>
                Customer will receive this invoice + payment link via email & SMS.
              </Text>

              {/* Invoice Preview */}
              <View style={styles.invoicePreview}>
                <View style={styles.invoicePreviewHeader}>
                  <Text style={styles.invoicePreviewTo}>To: {job.quote.customer_name}</Text>
                  <Text style={styles.invoicePreviewJob} numberOfLines={2}>
                    {activeQuote.job_summary}
                  </Text>
                </View>

                {activeQuote.line_items.map((item, i) => (
                  <View key={i} style={styles.invoicePreviewRow}>
                    <Text style={styles.invoicePreviewDesc} numberOfLines={1}>{item.description}</Text>
                    <Text style={styles.invoicePreviewCost}>{'\u00A3'}{item.estimated_cost.toLocaleString()}</Text>
                  </View>
                ))}

                <View style={styles.invoicePreviewDivider} />
                <View style={styles.invoicePreviewRow}>
                  <Text style={styles.invoicePreviewTotalLabel}>Total</Text>
                  <View style={styles.modalInputRow}>
                    <Text style={styles.modalCurrency}>{'\u00A3'}</Text>
                    <TextInput
                      style={styles.modalInput}
                      value={invoiceAmount}
                      onChangeText={setInvoiceAmount}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={colors.text.tertiary}
                    />
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <Button
                  variant="outline"
                  title="Cancel"
                  onPress={() => setInvoiceModalVisible(false)}
                  size="sm"
                  fullWidth
                />
              </View>
              <View style={{ flex: 2 }}>
                <Button
                  title={invoiceSending ? 'Sending...' : 'Send Invoice'}
                  onPress={handleSendInvoice}
                  loading={invoiceSending}
                  size="sm"
                  fullWidth
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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

  // Pipeline tracker
  pipelineCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  pipelineStep: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  pipelineDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.screen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipelineDotActive: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  pipelineDotCurrent: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  pipelineLine: {
    height: 2,
    flex: 1,
    backgroundColor: colors.border.light,
    marginTop: 9,
  },
  pipelineLineActive: {
    backgroundColor: '#34C759',
  },
  pipelineLabel: {
    ...typography.tiny,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
  pipelineLabelActive: {
    color: '#34C759',
  },
  pipelineLabelCurrent: {
    color: '#34C759',
    fontFamily: typography.labelSm.fontFamily,
  },

  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroName: {
    ...typography.h2,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.sm,
  },
  // Hero row styles
  heroRowText: {
    ...typography.bodySm,
    color: colors.text.primary,
    paddingVertical: 4,
  },
  heroRowMeta: {
    ...typography.bodySm,
    color: colors.text.secondary,
    paddingVertical: 4,
  },
  heroRowLink: {
    ...typography.bodySm,
    color: colors.accent,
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
    gap: spacing.sm,
  },
  heroPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroPrice: {
    fontSize: 34,
    fontFamily: typography.display.fontFamily,
    letterSpacing: -1,
    color: colors.text.primary,
  },
  heroSummary: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginTop: spacing.sm,
  },
  seeMoreText: {
    ...typography.captionBold,
    color: colors.accent,
    marginTop: spacing.xs,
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
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  heroDetailValue: {
    ...typography.label,
    color: colors.text.primary,
  },
  stageBadge: {
    backgroundColor: colors.bg.input,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  stageBadgeOfficial: {
    backgroundColor: colors.statusBg.success,
  },
  stageBadgeText: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    fontSize: 11,
  },
  stageBadgeTextOfficial: {
    color: colors.status.success,
  },
  summaryPayoutLabel: {
    ...typography.label,
    color: colors.text.primary,
  },
  summaryPayoutValue: {
    ...typography.h3,
    color: colors.status.success,
  },

  // Details grouped card
  detailsCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  detailsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  sectionBadge: {
    backgroundColor: colors.statusBg.warning,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  sectionBadgeText: {
    ...typography.captionBold,
    color: colors.accent,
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
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  detailValue: {
    ...typography.label,
    color: colors.text.primary,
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

  // Create Official Quote CTA
  createOfficialCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  ctaTitle: {
    ...typography.label,
    color: colors.white,
  },

  // Quote label row (legacy — kept for reference)
  quoteLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  officialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.statusBg.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  officialBadgeText: {
    ...typography.captionBold,
    color: colors.status.success,
    fontSize: 10,
  },

  // AI description
  aiDescCard: {
    backgroundColor: colors.bg.card,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  aiDescLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
    fontSize: 10,
  },
  aiDescText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    fontStyle: 'italic',
  },

  // Sections
  section: { marginBottom: spacing.xl },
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
  lineItemTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.bg.screen,
  },
  lineItemTotalLabel: {
    ...typography.label,
    color: colors.text.primary,
  },
  lineItemTotalValue: {
    ...typography.h3,
    color: colors.text.primary,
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

  notesContainer: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  notesBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  notesBullet: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    lineHeight: 20,
  },
  notesBulletText: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    flex: 1,
  },

  // Equipment
  equipmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  equipmentInfo: { flex: 1, marginRight: spacing.md },
  equipmentName: {
    ...typography.label,
    fontSize: 15,
    color: colors.text.primary,
  },
  equipmentDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  concernBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
  },
  concernText: {
    ...typography.labelSm,
    fontSize: 11,
  },

  // Payment card
  paymentCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
    ...shadows.md,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentLabel: {
    ...typography.body,
    fontSize: 15,
    color: colors.text.secondary,
  },
  paymentValue: {
    ...typography.label,
    fontSize: 15,
    color: colors.text.primary,
  },
  payoutLabel: {
    ...typography.h3,
    color: colors.text.primary,
  },
  payoutValue: {
    ...typography.h2,
    color: colors.text.primary,
  },

  // Collapsible conversation
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  conversationCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.lg,
    marginTop: spacing.md,
    ...shadows.sm,
  },
  messageRow: { gap: spacing.xs },
  roleLabel: {
    ...typography.labelSm,
    fontSize: 12,
  },
  messageText: {
    ...typography.body,
    fontSize: 15,
    color: colors.text.primary,
    lineHeight: 22,
  },


  // Invoice Sent Card
  invoiceSentCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.xl,
    overflow: 'hidden',
    ...shadows.sm,
  },
  invoiceSentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  invoiceSentTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  invoiceSentAmount: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 1,
  },
  invoiceStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  invoiceActions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  invoiceActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  invoiceActionText: {
    ...typography.captionBold,
    color: colors.text.secondary,
    fontSize: 12,
  },
  invoiceActionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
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
    backgroundColor: 'transparent',
  },

  // Invoice Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: colors.bg.card,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: layout.cardPadding + spacing.md,
    paddingBottom: spacing.xxxl,
  },
  modalTitle: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  modalHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
    lineHeight: 18,
  },
  invoicePreview: {
    backgroundColor: colors.bg.screen,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  invoicePreviewHeader: {
    marginBottom: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  invoicePreviewTo: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  invoicePreviewJob: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  invoicePreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  invoicePreviewDesc: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  invoicePreviewCost: {
    ...typography.label,
    color: colors.text.primary,
  },
  invoicePreviewDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.default,
    marginVertical: spacing.sm,
  },
  invoicePreviewTotalLabel: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 16,
  },
  downloadPdfBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 10,
    marginTop: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: 'rgba(249, 105, 0, 0.06)',
  },
  downloadPdfText: {
    ...typography.label,
    color: colors.accent,
    marginLeft: 6,
    fontWeight: '600' as const,
  },
  modalInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 44,
    minWidth: 110,
  },
  modalCurrency: {
    ...typography.label,
    color: colors.text.secondary,
    fontSize: 18,
    marginRight: spacing.xs,
  },
  modalInput: {
    ...typography.label,
    color: colors.text.primary,
    fontSize: 18,
    flex: 1,
    paddingVertical: 0,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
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
    borderWidth: 1,
    borderColor: colors.border.light,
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
