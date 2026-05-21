import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TextStyle,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { searchAddresses, AddressSuggestion } from '../../lib/geocoding';

// SPT-120 — search-as-you-type address picker for the customer quote
// flow. Replaces the plain "Property Address" TextInput so customers
// commit to a real, geocoded location instead of free-typing whatever
// they want and leaving the JobDetail map guessing.
//
// Behaviour:
//   • Keystrokes debounce for 250ms before hitting Nominatim
//   • Each new query aborts the previous in-flight fetch (via AbortController)
//   • Suggestions render under the input — tap to commit
//   • Once committed, `verified` flips true and the suggestions collapse
//   • Editing the committed value re-opens the suggestion list and
//     flips `verified` back to false until the user picks again
//
// Parent owns the value through `value` + `onChange`. `onChange` fires
// every keystroke with `verified=false`; on a tap, fires once with
// `verified=true` and the picked lat/lng.

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 3;

type Change = {
  address: string;
  lat?: number;
  lng?: number;
  verified: boolean;
};

type Props = {
  value: string;
  onChange: (next: Change) => void;
  placeholder?: string;
  textInputStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** SPT-291 — when false, the input is read-only and the autocomplete
   *  dropdown is suppressed. Used by EICRFormBody when the cert is
   *  locked (status='completed' + not in edit-override). */
  editable?: boolean;
};

export default function AddressAutocomplete({
  value,
  onChange,
  placeholder = 'Property Address',
  textInputStyle,
  containerStyle,
  editable = true,
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  // `committed` tracks whether the *current* `value` came from a tap.
  // It flips back to false the moment the user types again.
  const [committed, setCommitted] = useState(false);
  // Hide suggestions on blur — keeps the focus ring clean. The list
  // re-opens on focus if there's an active query.
  const [focused, setFocused] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Run the debounced search whenever the value changes — but skip the
  // post-commit echo where the value matches the formatted address we
  // just committed (otherwise tapping a suggestion would immediately
  // re-fetch the same suggestion list).
  useEffect(() => {
    if (committed) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setLoading(false);
      // Cancel any in-flight request — short queries don't need them.
      abortRef.current?.abort();
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      // Abort the previous in-flight fetch — only the latest query matters.
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const results = await searchAddresses(value, ctrl.signal);
      // Guard against late responses landing after we've moved on.
      if (ctrl.signal.aborted) return;
      setSuggestions(results);
      setLoading(false);
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, committed]);

  // Cleanup on unmount — kill any pending fetch / timeout.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleType = (text: string) => {
    setCommitted(false);
    onChange({ address: text, verified: false });
  };

  const handlePick = (s: AddressSuggestion) => {
    // SPT-120 v3 — house-number preservation. OSM doesn't index every
    // individual house, so picking a street-level result like "Apple
    // Close, Blackburn, BB2 1WA" used to drop the user's typed "10".
    // If the user's query starts with a number-and-space prefix and
    // the picked suggestion's primary doesn't already start with that
    // number, prepend it. Result: "10 Apple Close, Blackburn, BB2 1WA".
    let finalFormatted = s.formatted;
    const userNumberMatch = value.trim().match(/^(\d+[a-z]?)\s+/i);
    const userNumber = userNumberMatch?.[1];
    if (userNumber && !/^\d/.test(s.primary.trim())) {
      finalFormatted = `${userNumber} ${s.formatted}`;
    }

    setCommitted(true);
    setSuggestions([]);
    onChange({
      // SPT-120 v2 — commit the clean "Street, Town, Postcode" string
      // (Photon's structured fields joined) instead of the raw verbose
      // display_name. What the customer would actually write on their
      // door, what the electrician would actually invoice to.
      address: finalFormatted,
      lat: s.lat,
      lng: s.lng,
      verified: true,
    });
  };

  const showSuggestions = focused && !committed && (loading || suggestions.length > 0);

  return (
    <View style={containerStyle}>
      <View style={styles.inputWrap}>
        <TextInput
          style={[styles.input, textInputStyle]}
          placeholder={placeholder}
          placeholderTextColor={colors.text.tertiary}
          value={value}
          onChangeText={handleType}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() =>
            // Tiny delay so a tap on a suggestion lands BEFORE the blur
            // collapses the list and unmounts the suggestion's
            // TouchableOpacity. 120ms is below the ~140ms it takes for
            // an iOS tap to register through TouchableOpacity.
            setTimeout(() => setFocused(false), 120)
          }
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
        {committed && (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark" size={12} color={colors.white} />
          </View>
        )}
        {loading && !committed && (
          <View style={styles.spinnerSlot}>
            <ActivityIndicator size="small" color={colors.text.tertiary} />
          </View>
        )}
      </View>

      {showSuggestions && (
        <View style={styles.suggestionsCard}>
          {loading && suggestions.length === 0 ? (
            <View style={styles.suggestionEmpty}>
              <ActivityIndicator size="small" color={colors.text.tertiary} />
              <Text style={styles.suggestionEmptyText}>Searching addresses…</Text>
            </View>
          ) : suggestions.length === 0 ? (
            <View style={styles.suggestionEmpty}>
              <Text style={styles.suggestionEmptyText}>No matches yet — keep typing.</Text>
            </View>
          ) : (
            // SPT-120 v3 — wrap the rows in a ScrollView with a max
            // height so a long suggestion list scrolls inside the card
            // instead of pushing the rest of the form down. nestedScrollEnabled
            // lets it work cleanly even when the parent screen is also a
            // ScrollView. keyboardShouldPersistTaps means picking a
            // suggestion doesn't dismiss the keyboard before the tap
            // registers.
            <ScrollView
              style={styles.suggestionsScroll}
              keyboardShouldPersistTaps="always"
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
            >
              {suggestions.map((s, i) => (
                <TouchableOpacity
                  key={`${s.lat},${s.lng}-${i}`}
                  style={[styles.suggestionRow, i > 0 && styles.suggestionDivider]}
                  activeOpacity={0.55}
                  onPress={() => handlePick(s)}
                 accessibilityRole="button">
                  <View style={styles.suggestionIconCircle}>
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={colors.text.secondary}
                    />
                  </View>
                  <View style={styles.suggestionTextStack}>
                    <Text style={styles.suggestionPrimary} numberOfLines={1}>
                      {s.primary}
                    </Text>
                    {s.secondary ? (
                      <Text style={styles.suggestionSecondary} numberOfLines={1}>
                        {s.secondary}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.text.tertiary}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.text.primary,
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  spinnerSlot: {
    marginLeft: spacing.sm,
  },
  // SPT-120 v3 — tighter card. White bg, hairline border, soft shadow.
  // Capped height so a long list scrolls within itself.
  suggestionsCard: {
    marginTop: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    overflow: 'hidden',
  },
  suggestionsScroll: {
    maxHeight: 280,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  suggestionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  // Small grey-circle icon container so the leading pin is visually
  // anchored even when the primary line is short.
  suggestionIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTextStack: {
    flex: 1,
    flexDirection: 'column',
    gap: 1,
  },
  suggestionPrimary: {
    ...typography.label,
    fontSize: 15,
    color: colors.text.primary,
  },
  suggestionSecondary: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  suggestionEmpty: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  suggestionEmptyText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
  },
});
