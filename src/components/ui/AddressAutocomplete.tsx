import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextStyle,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../constants/colors';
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
};

export default function AddressAutocomplete({
  value,
  onChange,
  placeholder = 'Property Address',
  textInputStyle,
  containerStyle,
}: Props) {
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
    setCommitted(true);
    setSuggestions([]);
    onChange({
      // SPT-120 v2 — commit the clean "Street, Town, Postcode" string
      // (Photon's structured fields joined) instead of the raw verbose
      // display_name. What the customer would actually write on their
      // door, what the electrician would actually invoice to.
      address: s.formatted,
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
              <Text style={styles.suggestionEmptyText}>Searching…</Text>
            </View>
          ) : suggestions.length === 0 ? (
            <View style={styles.suggestionEmpty}>
              <Text style={styles.suggestionEmptyText}>No matches yet — keep typing.</Text>
            </View>
          ) : (
            suggestions.map((s, i) => (
              <TouchableOpacity
                key={`${s.lat},${s.lng}-${i}`}
                style={[styles.suggestionRow, i > 0 && styles.suggestionDivider]}
                activeOpacity={0.65}
                onPress={() => handlePick(s)}
              >
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={colors.text.tertiary}
                  style={styles.suggestionIcon}
                />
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
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
  suggestionsCard: {
    marginTop: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  suggestionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  suggestionIcon: {
    marginRight: spacing.sm,
  },
  suggestionTextStack: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  suggestionPrimary: {
    ...typography.label,
    color: colors.text.primary,
  },
  suggestionSecondary: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  suggestionEmpty: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  suggestionEmptyText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
  },
});
