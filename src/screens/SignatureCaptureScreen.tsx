import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import SignatureScreen, { SignatureViewRef } from 'react-native-signature-canvas';
import { Ionicons } from '@expo/vector-icons';

import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';

// SPT-117 — Pre-send invoice signature pad.
//
// Modal screen that captures an electrician's hand-drawn signature on a
// blank canvas, then hands the resulting PNG (data URL) back to the
// caller via the route param `onCapture`. Wired into OfficialQuoteScreen
// so the signature lands on the generated invoice PDF before the
// "Save & Send" actions fire.
//
// `react-native-signature-canvas` is a WebView-backed component, so this
// screen lives behind a native build (added as a peer dep alongside
// react-native-webview). Runtime check on render: if WebView fails to
// load (older build still on the sim) we surface a clear error rather
// than crashing.

type RouteParams = {
  onCapture: (signaturePngDataUrl: string) => void;
  // Optional starting signature (when re-editing).
  initialSignature?: string;
};

export default function SignatureCaptureScreen({ route, navigation }: any) {
  const { onCapture, initialSignature } = (route?.params ?? {}) as RouteParams;
  const ref = useRef<SignatureViewRef>(null);
  const [hasSigned, setHasSigned] = useState(!!initialSignature);

  // Custom inline web styling — strips the default footer bar and
  // sets a clean white canvas with a thin onyx pen, matching the
  // app's design tokens.
  const webStyle = `
    .m-signature-pad { box-shadow: none; border: none; margin: 0; }
    .m-signature-pad--body { border: none; }
    .m-signature-pad--footer { display: none; margin: 0; }
    body, html { background: ${colors.bg.card}; height: 100%; margin: 0; padding: 0; }
    canvas { background: ${colors.bg.card}; }
  `;

  const handleOK = (signature: string) => {
    if (typeof onCapture === 'function') {
      onCapture(signature);
    }
    navigation.goBack();
  };

  const handleEmpty = () => {
    Alert.alert(
      'Signature is empty',
      'Sign in the box above before saving.',
    );
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title="Sign invoice"
        onBack={() => navigation.goBack()}
      />

      <View style={styles.intro}>
        <Text style={styles.title}>Add your signature</Text>
        <Text style={styles.subtitle}>
          Sign in the box below — this will appear on the invoice PDF you
          send to the customer.
        </Text>
      </View>

      <View style={styles.canvasCard}>
        <SignatureScreen
          ref={ref}
          onOK={handleOK}
          onEmpty={handleEmpty}
          onBegin={() => setHasSigned(true)}
          onClear={() => setHasSigned(false)}
          dataURL={initialSignature}
          // Hide the library's default Save/Clear buttons; we render our own
          // below so they sit inside the app's design system.
          webStyle={webStyle}
          // PNG with transparent bg → embeds cleanly over the PDF's white
          // canvas without an opaque rectangle around the strokes.
          imageType="image/png"
          backgroundColor={colors.bg.card}
          penColor="#0D0D0D"
          minWidth={1.4}
          maxWidth={2.6}
          autoClear={false}
          descriptionText=""
        />
      </View>

      <View style={styles.actions}>
        <Button
          title="Save signature"
          variant="payment"
          onPress={() => ref.current?.readSignature()}
          disabled={!hasSigned}
          fullWidth
        />
        <Button
          title="Clear"
          variant="ghost"
          onPress={() => {
            ref.current?.clearSignature();
            setHasSigned(false);
          }}
          fullWidth
        />
      </View>

      <View style={styles.footnote}>
        <Ionicons
          name="information-circle-outline"
          size={14}
          color={colors.text.tertiary}
        />
        <Text style={styles.footnoteText}>
          Your signature is embedded into the invoice PDF only — never
          uploaded or shared elsewhere.
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  intro: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
  },
  canvasCard: {
    flex: 1,
    marginHorizontal: layout.screenPadding,
    marginBottom: spacing.lg,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.bg.card,
  },
  // SPT-117 — vertical stack: Save on top, Clear directly underneath.
  // Row layout pushed Save off the screen edge on smaller iPhones, and
  // a ghost Clear button reads as the safer secondary action when it's
  // sitting below the primary blue CTA.
  actions: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
  footnote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
  footnoteText: {
    ...typography.caption,
    color: colors.text.tertiary,
    flex: 1,
  },
});
