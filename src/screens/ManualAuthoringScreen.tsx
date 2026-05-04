import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ScreenContainer,
  ScreenHeader,
  Button,
  AddressAutocomplete,
} from '../components/ui';
import VoiceDictationOverlay from '../components/ui/VoiceDictationOverlay';
import NumericTextInput from '../components/ui/NumericTextInput';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useVoiceCapture } from '../hooks/useVoiceCapture';
import { parseVoiceToQuote } from '../lib/voice-quote-parser';
import { emailValidationError } from '../lib/validators';
import { useAuth } from '../contexts/AuthContext';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { supabase } from '../lib/supabase';
import { Quote, LineItem } from '../types/quote';
import { formatGBP } from '../lib/utils';

// SPT-161 — AI-free quote authoring. The electrician fills every line
// themselves: customer, line items, costs, notes. No Gemini in the
// pricing path — every number on this screen comes from the electrician.
//
// Voice mode IS allowed to use the existing parseVoiceToQuote helper:
// it transcribes what the electrician said and structures it into line
// items, but the prices are still the electrician's words. Whenever the
// helper isn't available (no signal, Gemini quota), the typing path
// stays fully usable. That's the whole point of this screen — never
// blocked on AI.

type EditableLineItem = LineItem & { id: string };

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyLineItem(): EditableLineItem {
  return {
    id: makeId('li'),
    description: '',
    estimated_hours: 0,
    estimated_cost: 0,
  };
}

export default function ManualAuthoringScreen({
  navigation,
}: {
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight, meta: kbMeta } =
    useKeyboard();
  const [vatRegistered, setVatRegistered] = useState(false);

  // Sticky bottom-bar slide. iOS reports the keyboard's animation
  // duration on keyboardWillShow/Hide; we pipe it into Animated.timing
  // so the bar tracks the keyboard frame-perfectly instead of snapping
  // when paddingBottom flips. 34pt is the home-indicator inset; rises
  // to `keyboardHeight + spacing.sm` while the keyboard is up. Native
  // driver is off because paddingBottom isn't transform-backed.
  const HOME_INDICATOR_PAD = 34;
  const padBottom = useRef(new Animated.Value(HOME_INDICATOR_PAD)).current;
  useEffect(() => {
    Animated.timing(padBottom, {
      toValue: keyboardUp ? keyboardHeight + spacing.sm : HOME_INDICATOR_PAD,
      duration: kbMeta.duration,
      useNativeDriver: false,
    }).start();
  }, [keyboardUp, keyboardHeight, kbMeta.duration, padBottom]);

  // ai_training.vat_registered isn't on the AuthContext cache today, so
  // fetch the single column on mount. Falls back to false if the row
  // doesn't exist yet (per SPT-72 it's created lazily) or the read
  // fails — VAT then stays off and the electrician can still author.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('ai_training')
        .select('vat_registered')
        .eq('electrician_id', user.id)
        .maybeSingle();
      if (!cancelled && data?.vat_registered) setVatRegistered(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [addressLat, setAddressLat] = useState<number | undefined>(undefined);
  const [addressLng, setAddressLng] = useState<number | undefined>(undefined);
  const [addressVerified, setAddressVerified] = useState(false);

  const [jobSummary, setJobSummary] = useState('');
  const [lineItems, setLineItems] = useState<EditableLineItem[]>([
    emptyLineItem(),
  ]);
  const [notes, setNotes] = useState('');

  const [voiceMode, setVoiceMode] = useState(false);

  // Voice transcript → line items. Gemini is only doing structure
  // extraction here, not pricing — every figure was spoken by the
  // electrician.
  const handleVoiceProcess = useCallback(async (transcript: string) => {
    try {
      const parsed = await parseVoiceToQuote(transcript);
      if (parsed.customerName && !customerName) setCustomerName(parsed.customerName);
      if (parsed.jobSummary && !jobSummary) setJobSummary(parsed.jobSummary);
      if (parsed.notes) {
        const incomingNote = parsed.notes;
        setNotes((prev) => (prev ? `${prev}\n${incomingNote}` : incomingNote));
      }
      if (parsed.lineItems.length > 0) {
        const incoming = parsed.lineItems.map((li) => ({
          id: makeId('li'),
          description: li.description,
          estimated_hours: li.estimated_hours,
          estimated_cost: li.estimated_cost,
        }));
        // Replace the empty seed row if it's still untouched, otherwise
        // append so the electrician doesn't lose what they already typed.
        setLineItems((prev) => {
          const stripped = prev.filter(
            (li) => li.description.trim() || li.estimated_cost > 0,
          );
          return stripped.length === 0 ? incoming : [...stripped, ...incoming];
        });
      }
    } catch (e: any) {
      // Parsing failure isn't fatal — the electrician still has the
      // raw transcript displayed and the typing path. Drop the
      // transcript into Notes so nothing is lost.
      setNotes((prev) => prev ? `${prev}\n${transcript}` : transcript);
    }
    setVoiceMode(false);
    return null;
  }, [customerName, jobSummary]);

  const voice = useVoiceCapture({ onProcess: handleVoiceProcess });

  const updateLineItem = (id: string, patch: Partial<LineItem>) => {
    setLineItems((prev) =>
      prev.map((li) => (li.id === id ? { ...li, ...patch } : li)),
    );
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => {
      const next = prev.filter((li) => li.id !== id);
      return next.length === 0 ? [emptyLineItem()] : next;
    });
  };

  const addLineItem = () => {
    setLineItems((prev) => [...prev, emptyLineItem()]);
  };

  const subtotal = useMemo(
    () =>
      lineItems.reduce(
        (sum, li) => sum + (Number(li.estimated_cost) || 0),
        0,
      ),
    [lineItems],
  );

  const vatAmount = vatRegistered ? subtotal * 0.2 : 0;
  const total = subtotal + vatAmount;

  const handleSave = () => {
    const usable = lineItems.filter(
      (li) => li.description.trim() && li.estimated_cost > 0,
    );
    if (usable.length === 0) {
      Alert.alert(
        'Add at least one line',
        'Add a description and a price to at least one line before saving the quote.',
      );
      return;
    }
    if (!customerName.trim()) {
      Alert.alert(
        'Customer name needed',
        'Add the customer name so the quote can be sent.',
      );
      return;
    }

    const quote: Quote = {
      customer_name: customerName.trim(),
      customer_address: customerAddress.trim() || undefined,
      job_summary: jobSummary.trim() || usable[0].description,
      line_items: usable.map((li) => ({
        description: li.description.trim(),
        estimated_hours: Number(li.estimated_hours) || 0,
        estimated_cost: Number(li.estimated_cost) || 0,
      })),
      total_estimate_low: total,
      total_estimate_high: total,
      notes: notes.trim(),
      urgency: 'routine',
      timestamp: new Date().toISOString(),
    };

    const transcript = [
      {
        id: 'authored-1',
        role: 'system' as const,
        text: `Quote authored manually for ${customerName.trim()}.`,
        timestamp: Date.now(),
      },
    ];

    navigation.replace('QuoteReview', {
      quote,
      transcript,
      equipment: [],
      source: 'manual',
      customerPhone: customerPhone.trim() || undefined,
      customerEmail: customerEmail.trim() || undefined,
      customerLat: addressLat,
      customerLng: addressLng,
      customerAddressVerified: addressVerified,
    });
  };

  const handleBack = () => {
    if (voiceMode) {
      voice.cancel?.();
      setVoiceMode(false);
      return;
    }
    navigation.goBack();
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title="Write Quote"
        onBack={handleBack}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              if (voiceMode) {
                voice.cancel?.();
                setVoiceMode(false);
              } else {
                setVoiceMode(true);
              }
            }}
            style={{ padding: spacing.xs }}
            activeOpacity={0.7}
            accessibilityLabel={voiceMode ? 'Exit voice mode' : 'Dictate quote'}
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
          hint={
            voice.isProcessing
              ? 'Structuring your dictation into line items'
              : undefined
          }
        />
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          // Reserve space so the sticky bottom bar (Continue button) never
          // overlaps the totals card or footnote at rest.
          { paddingBottom: spacing.xxxl + 80 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Customer block */}
        <Text style={styles.sectionLabel}>CUSTOMER</Text>
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Customer name"
            placeholderTextColor={colors.text.tertiary}
            value={customerName}
            onChangeText={setCustomerName}
            autoCapitalize="words"
          />
          <View style={styles.divider} />
          <AddressAutocomplete
            value={customerAddress}
            onChange={({ address: a, lat, lng, verified }) => {
              setCustomerAddress(a);
              setAddressLat(lat);
              setAddressLng(lng);
              setAddressVerified(verified);
            }}
            placeholder="Address"
            textInputStyle={styles.input}
          />
          <View style={styles.divider} />
          <TextInput
            style={styles.input}
            placeholder="Phone"
            placeholderTextColor={colors.text.tertiary}
            value={customerPhone}
            onChangeText={setCustomerPhone}
            keyboardType="phone-pad"
          />
          <View style={styles.divider} />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.text.tertiary}
            value={customerEmail}
            onChangeText={setCustomerEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {/* SPT-187 — inline email validation. Empty is fine here
              (email is optional on the customer record) — only flag
              if the user typed something that isn't email-shaped. */}
          {(() => {
            const err = emailValidationError(customerEmail);
            if (!err) return null;
            return <Text style={styles.fieldError}>{err}</Text>;
          })()}
        </View>

        {/* Job summary */}
        <Text style={styles.sectionLabel}>JOB SUMMARY</Text>
        <View style={styles.card}>
          <TextInput
            style={[styles.input, styles.multiline]}
            placeholder="One-line description of the work"
            placeholderTextColor={colors.text.tertiary}
            value={jobSummary}
            onChangeText={setJobSummary}
            multiline
          />
        </View>

        {/* Line items */}
        <View style={styles.lineHeaderRow}>
          <Text style={styles.sectionLabel}>LINE ITEMS</Text>
          <TouchableOpacity onPress={addLineItem} style={styles.addLineButton} activeOpacity={0.7}>
            <Ionicons name="add" size={16} color={colors.accent} />
            <Text style={styles.addLineText}>Add line</Text>
          </TouchableOpacity>
        </View>
        {lineItems.map((li, idx) => (
          <View key={li.id} style={styles.lineCard}>
            <View style={styles.lineCardHeader}>
              <Text style={styles.lineIndex}>#{idx + 1}</Text>
              <TouchableOpacity
                onPress={() => removeLineItem(li.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={colors.text.tertiary}
                />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.lineDescription}
              placeholder="What you're doing (e.g. Replace consumer unit)"
              placeholderTextColor={colors.text.tertiary}
              value={li.description}
              onChangeText={(t) => updateLineItem(li.id, { description: t })}
              multiline
            />
            <View style={styles.lineNumericRow}>
              <View style={styles.lineNumericField}>
                <Text style={styles.lineFieldLabel}>Hours</Text>
                <NumericTextInput
                  style={styles.lineNumericInput}
                  value={li.estimated_hours}
                  onChangeValue={(v) =>
                    updateLineItem(li.id, { estimated_hours: v })
                  }
                  placeholder="0"
                  placeholderTextColor={colors.text.tertiary}
                />
              </View>
              <View style={styles.lineNumericField}>
                <Text style={styles.lineFieldLabel}>Price (£)</Text>
                <NumericTextInput
                  style={styles.lineNumericInput}
                  value={li.estimated_cost}
                  onChangeValue={(v) =>
                    updateLineItem(li.id, { estimated_cost: v })
                  }
                  placeholder="0"
                  placeholderTextColor={colors.text.tertiary}
                />
              </View>
            </View>
          </View>
        ))}

        {/* Notes */}
        <Text style={styles.sectionLabel}>NOTES (OPTIONAL)</Text>
        <View style={styles.card}>
          <TextInput
            style={[styles.input, styles.multilineLarge]}
            placeholder="Anything the customer should know"
            placeholderTextColor={colors.text.tertiary}
            value={notes}
            onChangeText={setNotes}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Totals */}
        <View style={styles.totalsCard}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Subtotal</Text>
            <Text style={styles.totalsValue}>{formatGBP(subtotal)}</Text>
          </View>
          {vatRegistered && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>VAT (20%)</Text>
              <Text style={styles.totalsValue}>{formatGBP(vatAmount)}</Text>
            </View>
          )}
          <View style={[styles.totalsRow, styles.totalsRowGrand]}>
            <Text style={styles.totalsGrandLabel}>Total</Text>
            <Text style={styles.totalsGrandValue}>{formatGBP(total)}</Text>
          </View>
        </View>

        <Text style={styles.footnote}>
          Every figure on this quote is yours, no AI pricing was applied.
        </Text>
      </ScrollView>

      {/* Sticky bottom bar — keeps the primary CTA reachable while the
          keyboard is open. Same pattern as OfficialQuoteScreen
          (`src/screens/OfficialQuoteScreen.tsx`) so the bar lifts flush
          above the keyboard via dynamic paddingBottom rather than
          KeyboardAvoidingView, which behaves unreliably on iOS 26. The
          button uses variant="payment" for the standard interactive
          blue called for in CLAUDE.md's footer-button convention. */}
      {!voiceMode && (
        <Animated.View style={[styles.bottomBar, { paddingBottom: padBottom }]}>
          <Button
            title="Continue to Review"
            onPress={handleSave}
            variant="payment"
            fullWidth
          />
        </Animated.View>
      )}
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    scrollContent: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxxl,
    },
    sectionLabel: {
      ...typography.caption,
      color: colors.text.tertiary,
      letterSpacing: 0.5,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    card: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border.light,
      ...shadows.sm,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border.light,
      marginLeft: spacing.lg,
    },
    input: {
      ...typography.body,
      color: colors.text.primary,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      minHeight: 48,
    },
    fieldError: {
      ...typography.caption,
      color: colors.status.error,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    multiline: {
      minHeight: 64,
      paddingVertical: spacing.md,
    },
    multilineLarge: {
      minHeight: 100,
      paddingVertical: spacing.md,
    },

    // Line items
    lineHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    addLineButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
    },
    addLineText: {
      ...typography.label,
      color: colors.accent,
    },
    lineCard: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border.light,
      padding: spacing.lg,
      marginBottom: spacing.sm,
      ...shadows.sm,
    },
    lineCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    lineIndex: {
      ...typography.caption,
      color: colors.text.tertiary,
      letterSpacing: 0.5,
    },
    lineDescription: {
      ...typography.body,
      color: colors.text.primary,
      paddingVertical: spacing.sm,
      minHeight: 44,
    },
    lineNumericRow: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    lineNumericField: {
      flex: 1,
    },
    lineFieldLabel: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginBottom: spacing.xs,
    },
    lineNumericInput: {
      ...typography.body,
      color: colors.text.primary,
      backgroundColor: colors.bg.input,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border.light,
      minHeight: 44,
    },

    // Totals
    totalsCard: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border.light,
      padding: spacing.lg,
      marginTop: spacing.lg,
      ...shadows.sm,
    },
    totalsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    totalsRowGrand: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      marginTop: spacing.sm,
      paddingTop: spacing.md,
    },
    totalsLabel: {
      ...typography.body,
      color: colors.text.secondary,
    },
    totalsValue: {
      ...typography.body,
      color: colors.text.primary,
    },
    totalsGrandLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    totalsGrandValue: {
      ...typography.h3,
      color: colors.text.primary,
    },

    footnote: {
      ...typography.caption,
      color: colors.text.tertiary,
      textAlign: 'center',
      marginTop: spacing.md,
      lineHeight: 18,
    },

    // Sticky bottom bar — see CLAUDE.md ("Coding Conventions" → keyboard
    // avoidance + footer button rules). paddingBottom is owned by an
    // Animated.Value driven by useKeyboard().meta.duration so the bar
    // slides smoothly with the keyboard instead of snapping.
    bottomBar: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      backgroundColor: colors.bg.screen,
    },
  });
