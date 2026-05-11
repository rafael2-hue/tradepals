import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { formatGBP } from '../../lib/utils';

// SPT-60 — AI-estimated price range shown as two labelled amounts ("MIN"
// and "MAX") linked by a neutral double-headed arrow, with a caption below
// making it explicit that the final price lands somewhere within the range.
// No gradient, no good/bad framing.
//
// SPT-197 — when the user has dialled in a definitive price (low === high),
// the MIN/MAX dual-column reads as misleading filler. Collapse to a single
// "Total" amount and drop the "lands somewhere between" caption.
export type EstimateRangeBarProps = {
  low: number;
  high: number;
  style?: StyleProp<ViewStyle>;
};

export default function EstimateRangeBar({ low, high, style }: EstimateRangeBarProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const isSinglePrice = low === high;

  if (isSinglePrice) {
    return (
      <View style={[styles.wrap, style]}>
        <Text style={styles.overline}>Total</Text>
        <Text style={styles.amount}>{formatGBP(high)}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row}>
        <View style={styles.column}>
          <Text style={styles.overline}>Min</Text>
          <Text style={styles.amount}>{formatGBP(low)}</Text>
        </View>
        <View style={styles.connector} />
        <View style={styles.column}>
          <Text style={styles.overline}>Max</Text>
          <Text style={styles.amount}>{formatGBP(high)}</Text>
        </View>
      </View>
      <Text style={styles.caption}>Your final price will land somewhere between these</Text>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  column: {
    flex: 1,
    alignItems: 'center',
  },
  connector: {
    width: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.default,
    marginHorizontal: spacing.sm,
  },
  overline: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  amount: {
    fontSize: 28,
    fontFamily: 'Inter_500Medium',
    letterSpacing: -0.6,
    color: colors.text.primary,
  },
  // Fine-print — matches the QuoteReview notes styling (tiny + tertiary
  // + italic) so it reads as an explanatory footnote, not a label.
  caption: {
    ...typography.tiny,
    color: colors.text.tertiary,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 15,
    marginTop: spacing.sm,
  },
});
