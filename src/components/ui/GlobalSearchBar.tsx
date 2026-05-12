// SPT-206 universal search bar — used at the top of every tab root
// (Home, Jobs, Certs, Network). Wraps a TextInput with avatar on the
// left, optional menu slot on the right, and an absolute-positioned
// results overlay that drops below when there's a query or focus.
//
// Tap a result → caller's onActivateResult fires; the caller knows
// how to navigate (push JobDetail, push EICRReview, run handler etc).
//
// Memory feedback "no piecemeal UX components": this is shared across
// 4 tab roots from day one with a single use case (universal search)
// — not a one-off primitive, so the abstraction is justified.

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import ProfileAvatarButton from './ProfileAvatarButton';
import {
  runGlobalSearch,
  GlobalSearchResult,
  GlobalSearchSources,
} from '../../lib/global-search';

type Props = {
  /** Data sources to search through. */
  sources: GlobalSearchSources;
  /** Called when a result row is tapped. */
  onActivateResult: (result: GlobalSearchResult) => void;
  /** Optional right-side slot (e.g. tab-specific overflow menu). */
  rightSlot?: React.ReactNode;
  /** Placeholder text. */
  placeholder?: string;
};

export default function GlobalSearchBar({
  sources,
  onActivateResult,
  rightSlot,
  placeholder = 'Search anything…',
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const results = useMemo(
    () => runGlobalSearch(query, sources),
    [query, sources],
  );

  const showDropdown = focused && results.length > 0;

  const handleActivate = (r: GlobalSearchResult) => {
    Keyboard.dismiss();
    setFocused(false);
    setQuery('');
    onActivateResult(r);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ProfileAvatarButton />
        <View style={styles.searchBar}>
          <Ionicons
            name="search"
            size={16}
            color={colors.text.tertiary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={colors.text.tertiary}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="never"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery('')}
              hitSlop={8}
              style={styles.searchClearBtn}
            >
              <Ionicons name="close-circle" size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
          )}
        </View>
        {rightSlot}
      </View>

      {showDropdown && (
        <View style={styles.dropdown}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {results.map((r) => (
              <TouchableOpacity
                key={r.key}
                style={styles.resultRow}
                activeOpacity={0.6}
                onPress={() => handleActivate(r)}
              >
                {/* SPT-225 - dropped the 32pt grey circle wrapper around
                    each action icon. The circles read as a template
                    pattern (Mail/Settings rows) and added visual weight
                    on what is essentially a quick-launch menu. Naked
                    icon at a slightly smaller size, secondary colour. */}
                <View style={styles.resultIcon}>
                  <Ionicons name={r.icon} size={16} color={colors.text.secondary} />
                </View>
                <View style={styles.resultText}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  {r.subtitle && (
                    <Text style={styles.resultSubtitle} numberOfLines={1}>
                      {r.subtitle}
                    </Text>
                  )}
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.text.tertiary}
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    wrap: {
      // Lets the dropdown overflow the search row without being
      // clipped by the parent's overflow:hidden (BlurView wrapper).
      // The dropdown itself uses absolute positioning relative to
      // this wrap.
      position: 'relative',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    searchBar: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bg.input,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.md,
      height: 36,
    },
    searchIcon: {
      marginRight: spacing.sm,
    },
    searchInput: {
      ...typography.body,
      color: colors.text.primary,
      flex: 1,
      paddingVertical: 0,
    },
    searchClearBtn: {
      padding: 2,
      marginLeft: spacing.xs,
    },
    dropdown: {
      position: 'absolute',
      top: 44, // search row height (~36) + small gap
      left: 0,
      right: 0,
      maxHeight: 360,
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border.light,
      // Lift above the BlurView so it reads as a popover, not flat
      // against the header.
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    // SPT-225 - was a 32pt grey circle. Now just a centring box so the
    // icon sits inline with the row text without a stamped background.
    resultIcon: {
      width: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultText: {
      flex: 1,
    },
    resultTitle: {
      ...typography.bodySm,
      color: colors.text.primary,
      fontWeight: '600',
    },
    resultSubtitle: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 1,
    },
  });
