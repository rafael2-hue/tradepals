/**
 * SPT-119 / SPT-117 — Signature pad wrapper.
 *
 * Thin wrapper over `react-native-signature-canvas` (WebView-based).
 * The library renders a touch-driven canvas inside a WebView and
 * returns a base64 PNG via `onOK`. We expose a tiny prop surface so
 * the rest of the app can swap libraries later without rewriting
 * every caller.
 *
 * IMPORTANT: This is a native dep. The bundle won't load until iOS
 * is rebuilt with `npx expo prebuild --platform ios` followed by an
 * Xcode archive (per the project's "build locally with Xcode" rule
 * in CLAUDE.md). Until then this component is a NO-OP — calling it
 * silently renders nothing rather than crashing on a missing native
 * module. Once prebuild lands, flip USE_NATIVE to true.
 */

import React, { useMemo, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

// SPT-119 — toggle to true once `expo prebuild` has been run and the
// iOS app has been Archived in Xcode. Leaving it false guards every
// existing code path from crashing if someone imports this before the
// rebuild lands.
const USE_NATIVE = false;

let SignatureScreen: any = null;
if (USE_NATIVE) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  SignatureScreen = require('react-native-signature-canvas').default;
}

export type SignaturePadHandle = {
  clear: () => void;
};

export type SignaturePadProps = {
  onCapture: (base64Png: string) => void;
  onClear?: () => void;
  height?: number;
};

const SignaturePad = React.forwardRef<SignaturePadHandle, SignaturePadProps>(
  ({ onCapture, onClear, height = 240 }, ref) => {
    const colors = useColors();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const innerRef = useRef<any>(null);

    React.useImperativeHandle(ref, () => ({
      clear: () => {
        innerRef.current?.clearSignature?.();
        onClear?.();
      },
    }));

    if (!USE_NATIVE || !SignatureScreen) {
      // Pre-rebuild placeholder. Same height as the live canvas so the
      // surrounding screen layout doesn't shift once the rebuild lands.
      return (
        <View style={[styles.placeholder, { height }]}>
          <Text style={styles.placeholderText}>
            Signature pad pending iOS rebuild. Run `npx expo prebuild --platform ios`
            and re-archive in Xcode, then flip `USE_NATIVE` in SignaturePad.tsx.
          </Text>
        </View>
      );
    }

    return (
      <SignatureScreen
        ref={innerRef}
        onOK={(base64DataUrl: string) => {
          // signature-canvas returns "data:image/png;base64,..." — split
          // off the prefix so callers get the raw payload pdf-lib expects.
          const idx = base64DataUrl.indexOf(',');
          onCapture(idx >= 0 ? base64DataUrl.slice(idx + 1) : base64DataUrl);
        }}
        descriptionText="Sign above"
        clearText="Clear"
        confirmText="Save"
        webStyle={`
          .m-signature-pad { box-shadow: none; border: none; height: 100%; }
          .m-signature-pad--body { border: 1px solid ${colors.border.light}; border-radius: 12px; }
          .m-signature-pad--footer { display: none; margin: 0; }
          body, html { background: transparent; }
        `}
        style={{ height }}
      />
    );
  },
);

SignaturePad.displayName = 'SignaturePad';

export default SignaturePad;

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  placeholder: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.bg.input,
    padding: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
});
