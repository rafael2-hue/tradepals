// SPT-217 — HSV colour picker used on InvoiceBrandingScreen for the
// primary + secondary brand colours. Replaces the old fixed-palette
// swatch grid so electricians can pick any colour, not 8 presets.
//
// Three controls, all bound to the same HSV state:
//   1. 2D saturation/value pad (square). Thumb drags via PanResponder.
//   2. Hue slider (horizontal rainbow). Thumb drags via PanResponder.
//   3. Hex text input — accepts "#RRGGBB" or "RRGGBB". Commits to
//      state when it parses to a valid 6-char hex (or on blur).
//
// HSV is the source of truth inside the picker. Hex is derived for
// the input + the onChange emit. Incoming `value` hex re-hydrates
// the HSV state on mount and whenever it changes externally.
//
// No new deps — uses expo-linear-gradient (already installed) for
// the rainbow + saturation gradients and the vanilla PanResponder
// for touch tracking. Works in Expo Go (no native build needed).

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  PanResponder,
  LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { radii } from '../../constants/radii';

type Props = {
  value: string;                       // hex like "#007AFF" or "#0D0D0D"
  onChange: (hex: string) => void;
};

// ── Colour math ─────────────────────────────────────────────────────

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

// HSV (h: 0-360, s: 0-1, v: 0-1) → RGB (0-255)
function hsvToRgb(h: number, s: number, v: number) {
  const c = v * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp >= 0 && hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = v - c;
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

// RGB (0-255) → HSV (h: 0-360, s: 0-1, v: 0-1)
function rgbToHsv(r: number, g: number, b: number) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function rgbToHex(r: number, g: number, b: number) {
  const t = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${t(r)}${t(g)}${t(b)}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(m)) return null;
  return {
    r: parseInt(m.slice(0, 2), 16),
    g: parseInt(m.slice(2, 4), 16),
    b: parseInt(m.slice(4, 6), 16),
  };
}

// ── Component ───────────────────────────────────────────────────────

const PAD_HEIGHT = 160;
const HUE_HEIGHT = 22;
const PAD_THUMB_SIZE = 20;
const HUE_THUMB_SIZE = 22;

export default function ColorPicker({ value, onChange }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // HSV is the source of truth; hex is derived.
  const [hsv, setHsv] = useState(() => {
    const rgb = hexToRgb(value) ?? { r: 0, g: 122, b: 255 };
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());

  // Refs the PanResponder callbacks read from — avoids stale closures
  // because PanResponder is created once in useRef.
  const padWidthRef = useRef(0);
  const hueWidthRef = useRef(0);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Re-hydrate when the parent passes a different hex (e.g. reset).
  // Compare hex-of-current-hsv against incoming value to avoid feedback
  // loops when WE were the ones that updated the parent.
  useEffect(() => {
    const rgb = hexToRgb(value);
    if (!rgb) return;
    const incomingHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    const currentRgb = hsvToRgb(hsvRef.current.h, hsvRef.current.s, hsvRef.current.v);
    const currentHex = rgbToHex(currentRgb.r, currentRgb.g, currentRgb.b);
    if (currentHex.toUpperCase() === value.toUpperCase()) return;
    setHsv(incomingHsv);
    setHexDraft(value.toUpperCase());
  }, [value]);

  // Pure-hue colour (s=1, v=1) at the current hue — used as the
  // right-hand stop of the saturation gradient.
  const pureHueRgb = useMemo(() => hsvToRgb(hsv.h, 1, 1), [hsv.h]);
  const pureHueHex = rgbToHex(pureHueRgb.r, pureHueRgb.g, pureHueRgb.b);

  // Current colour as hex — what we render in the preview swatch.
  const currentRgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const currentHex = rgbToHex(currentRgb.r, currentRgb.g, currentRgb.b);

  // Apply a new HSV: update local state + emit hex out.
  const apply = (next: { h: number; s: number; v: number }) => {
    setHsv(next);
    const { r, g, b } = hsvToRgb(next.h, next.s, next.v);
    const hex = rgbToHex(r, g, b);
    setHexDraft(hex);
    onChangeRef.current(hex);
  };

  // ── Gesture handlers (read fresh refs) ─────────────────────────
  const handlePadTouch = (x: number, y: number) => {
    const w = padWidthRef.current;
    if (w <= 0) return;
    const s = clamp(x / w, 0, 1);
    const v = 1 - clamp(y / PAD_HEIGHT, 0, 1);
    apply({ h: hsvRef.current.h, s, v });
  };

  const handleHueTouch = (x: number) => {
    const w = hueWidthRef.current;
    if (w <= 0) return;
    const h = clamp(x / w, 0, 1) * 360;
    apply({ ...hsvRef.current, h });
  };

  // PanResponder is created once in useRef but our handlers close
  // over fresh state every render — bridge with refs that the
  // panHandlers read lazily on each touch event.
  const handlePadTouchRef = useRef(handlePadTouch);
  handlePadTouchRef.current = handlePadTouch;
  const handleHueTouchRef = useRef(handleHueTouch);
  handleHueTouchRef.current = handleHueTouch;

  const padResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) =>
        handlePadTouchRef.current(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onPanResponderMove: (e) =>
        handlePadTouchRef.current(e.nativeEvent.locationX, e.nativeEvent.locationY),
    }),
  ).current;

  const hueResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => handleHueTouchRef.current(e.nativeEvent.locationX),
      onPanResponderMove: (e) => handleHueTouchRef.current(e.nativeEvent.locationX),
    }),
  ).current;

  const onPadLayout = (e: LayoutChangeEvent) => {
    padWidthRef.current = e.nativeEvent.layout.width;
  };
  const onHueLayout = (e: LayoutChangeEvent) => {
    hueWidthRef.current = e.nativeEvent.layout.width;
  };

  // Hex input — let the user type freely; commit when it parses.
  const onHexChange = (text: string) => {
    const cleaned = text.replace(/[^0-9a-fA-F#]/g, '').toUpperCase();
    setHexDraft(cleaned);
    const rgb = hexToRgb(cleaned);
    if (rgb) {
      const next = rgbToHsv(rgb.r, rgb.g, rgb.b);
      setHsv(next);
      onChangeRef.current(rgbToHex(rgb.r, rgb.g, rgb.b));
    }
  };
  const onHexBlur = () => {
    // Snap the input back to the canonical hex if the user left invalid input.
    const rgb = hexToRgb(hexDraft);
    if (!rgb) setHexDraft(currentHex);
  };

  // Thumb positions in pixels — derived from HSV + measured layout.
  const padThumbX = clamp(hsv.s * padWidthRef.current - PAD_THUMB_SIZE / 2, 0, padWidthRef.current - PAD_THUMB_SIZE);
  const padThumbY = clamp((1 - hsv.v) * PAD_HEIGHT - PAD_THUMB_SIZE / 2, 0, PAD_HEIGHT - PAD_THUMB_SIZE);
  const hueThumbX = clamp((hsv.h / 360) * hueWidthRef.current - HUE_THUMB_SIZE / 2, 0, hueWidthRef.current - HUE_THUMB_SIZE);

  return (
    <View>
      {/* 2D saturation/value pad. Two stacked gradients:
          - base: white → pure hue (left to right) = saturation
          - overlay: transparent → black (top to bottom) = value */}
      <View
        onLayout={onPadLayout}
        style={styles.pad}
        {...padResponder.panHandlers}
      >
        <LinearGradient
          colors={['#FFFFFF', pureHueHex]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFillObject}
        />
        <LinearGradient
          colors={['rgba(0,0,0,0)', '#000000']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFillObject}
        />
        <View
          pointerEvents="none"
          style={[
            styles.padThumb,
            {
              left: padThumbX,
              top: padThumbY,
              backgroundColor: currentHex,
            },
          ]}
        />
      </View>

      {/* Hue rainbow slider. */}
      <View
        onLayout={onHueLayout}
        style={styles.hueTrack}
        {...hueResponder.panHandlers}
      >
        <LinearGradient
          colors={['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFillObject}
        />
        <View
          pointerEvents="none"
          style={[
            styles.hueThumb,
            { left: hueThumbX, backgroundColor: pureHueHex },
          ]}
        />
      </View>

      {/* Hex input + live preview. */}
      <View style={styles.hexRow}>
        <View style={[styles.previewSwatch, { backgroundColor: currentHex }]} />
        <Text style={styles.hexHash}>#</Text>
        <TextInput
          style={styles.hexInput}
          value={hexDraft.replace(/^#/, '')}
          onChangeText={onHexChange}
          onBlur={onHexBlur}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          placeholder="007AFF"
          placeholderTextColor={colors.text.tertiary}
          returnKeyType="done"
        />
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    pad: {
      height: PAD_HEIGHT,
      borderRadius: radii.md,
      overflow: 'hidden',
      backgroundColor: '#FFFFFF',
    },
    padThumb: {
      position: 'absolute',
      width: PAD_THUMB_SIZE,
      height: PAD_THUMB_SIZE,
      borderRadius: PAD_THUMB_SIZE / 2,
      borderWidth: 3,
      borderColor: '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 2,
      elevation: 3,
    },
    hueTrack: {
      height: HUE_HEIGHT,
      borderRadius: HUE_HEIGHT / 2,
      overflow: 'hidden',
      marginTop: spacing.md,
      justifyContent: 'center',
    },
    hueThumb: {
      position: 'absolute',
      top: (HUE_HEIGHT - HUE_THUMB_SIZE) / 2,
      width: HUE_THUMB_SIZE,
      height: HUE_THUMB_SIZE,
      borderRadius: HUE_THUMB_SIZE / 2,
      borderWidth: 3,
      borderColor: '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 2,
      elevation: 3,
    },
    hexRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      backgroundColor: colors.bg.input,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    previewSwatch: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border.light,
    },
    hexHash: {
      ...typography.body,
      color: colors.text.tertiary,
      fontVariant: ['tabular-nums'],
    },
    hexInput: {
      flex: 1,
      ...typography.body,
      color: colors.text.primary,
      fontVariant: ['tabular-nums'],
      letterSpacing: 1,
      paddingVertical: 0,
    },
  });
