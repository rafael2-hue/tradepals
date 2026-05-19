// SPT-182 — branded badge for accounting integrations in Settings.
//
// Renders a coloured circle with the supplier's initials. Designed to
// be swapped for real PNG/SVG brand assets later — when an asset path
// is provided in `SUPPLIER_BRAND_ASSETS` below, it'll render that
// instead. Until then this is a clear, recognisable badge that's
// noticeably better than a generic Ionicons cube.

import React from 'react';
import { View, Text, Image, StyleSheet, ImageSourcePropType } from 'react-native';
import { colors } from '../../constants/colors';

type SupportedProvider = 'freeagent' | 'xero' | 'quickbooks' | 'sage' | 'wave';

type Brand = {
  initials: string;
  background: string;
  foreground: string;
};

const BRANDS: Record<SupportedProvider, Brand> = {
  // Brand colours pulled from public press kits / homepages.
  freeagent: { initials: 'FA', background: '#0095D5', foreground: '#FFFFFF' },
  xero: { initials: 'X', background: '#13B5EA', foreground: '#FFFFFF' },
  quickbooks: { initials: 'Q', background: '#2CA01C', foreground: '#FFFFFF' },
  sage: { initials: 'S', background: '#00DC06', foreground: '#0A1F0F' },
  wave: { initials: 'W', background: '#1F45FF', foreground: '#FFFFFF' },
};

// Real PNG/SVG brand assets. When an entry is present, the component
// renders the image inside a white circle. When missing, the
// initials-on-coloured-circle badge fallback is used.
const SUPPLIER_BRAND_ASSETS: Partial<Record<SupportedProvider, ImageSourcePropType>> = {
  freeagent: require('../../../assets/connections/freeagent.png'),
  xero: require('../../../assets/connections/xero.png'),
  // SPT-242 - official Intuit QuickBooks brand asset.
  quickbooks: require('../../../assets/connections/quickbooks.png'),
};

type Props = {
  provider: SupportedProvider | string;
  size?: number;
};

export default function ConnectionLogo({ provider, size = 28 }: Props) {
  const key = provider.toLowerCase() as SupportedProvider;
  const asset = SUPPLIER_BRAND_ASSETS[key];
  if (asset) {
    // SPT-182 — keep the circular badge shape Rafael asked for, but
    // render the real brand mark inside a white circle. Logo is
    // inset ~70% so it doesn't crowd the edges.
    const innerSize = Math.round(size * 0.7);
    return (
      <View
        style={[
          styles.assetCircle,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
        accessible
        accessibilityLabel={`${provider} logo`}
      >
        <Image
          source={asset}
          style={{ width: innerSize, height: innerSize }}
          resizeMode="contain"
        />
      </View>
    );
  }

  const brand = BRANDS[key] ?? {
    initials: provider.slice(0, 2).toUpperCase() || '?',
    background: '#525252',
    foreground: '#FFFFFF',
  };
  const fontSize = brand.initials.length === 1 ? size * 0.55 : size * 0.42;

  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: brand.background },
      ]}
      accessible
      accessibilityLabel={`${provider} logo`}
    >
      <Text
        style={{
          color: brand.foreground,
          fontSize,
          fontFamily: 'Inter_700Bold',
          letterSpacing: -0.4,
        }}
      >
        {brand.initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // SPT-276 — backgroundColor + borderColor pull from design tokens so
  // the wrapper tracks the palette even though the integration brand
  // colours (FreeAgent, Xero, QuickBooks, Sage, Wave) remain literal
  // brand hex per their official guidelines.
  assetCircle: {
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
});
