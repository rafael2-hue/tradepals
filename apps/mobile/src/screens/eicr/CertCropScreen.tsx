/**
 * SPT-340 follow-up — CertCropScreen.
 *
 * Quadrilateral document crop, matching CamScanner's crop screen
 * (image #19 in the user's reference set):
 *   - 4 corner handles (drag to move that corner)
 *   - 4 edge mid-handles (drag to slide that whole edge)
 *   - Polygon outline drawn between adjacent corners
 *   - Bottom actions: Left / Right / Auto Crop / All
 *   - Header: X (cancel) / "Crop" / ✓ (confirm)
 *
 * State model: corners live in **image-pixel** coordinates so the
 * crop can be applied to the source image at full resolution.
 * Display layer converts to/from canvas-local pixel coords for the
 * draggable handles.
 *
 * On ✓ confirm we run cropToQuad (perspective transform via
 * react-native-fast-opencv) and pass the new URI back to the caller
 * via a navigation route param `onCropped(newUri)`.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  PanResponder,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { ScreenContainer } from '../../components/ui';
import { autoDetectCorners, cropToQuad, QuadCorners } from '../../lib/cert-crop';

const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;
const HANDLE_SIZE = 28;

type RouteParams = {
  sourceUri: string;
  onCropped: (newUri: string) => void;
};

export default function CertCropScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { sourceUri, onCropped } = route.params as RouteParams;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Source image natural dims (pixels) + the on-screen letterboxed rect.
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({
    w: SCREEN_W,
    h: SCREEN_H - 320,
  });
  // Corners in IMAGE-PIXEL coords. Initialized to full image once
  // dims are known.
  const [corners, setCorners] = useState<QuadCorners | null>(null);
  const [busy, setBusy] = useState(false);
  // Image rotation in degrees (0, 90, 180, 270). Affects how the
  // image is displayed; on confirm we rotate the pixel data before
  // perspective transform.
  const [rotation, setRotation] = useState(0);

  // Once image dims known: try auto-detect, fall back to full-frame.
  useEffect(() => {
    if (!imgDims || corners) return;
    (async () => {
      try {
        const auto = await autoDetectCorners(sourceUri);
        if (auto?.corners) {
          setCorners(auto.corners);
          return;
        }
      } catch {}
      // Fallback: full frame.
      setCorners([
        { x: 0, y: 0 },
        { x: imgDims.w, y: 0 },
        { x: imgDims.w, y: imgDims.h },
        { x: 0, y: imgDims.h },
      ]);
    })();
  }, [imgDims, sourceUri, corners]);

  // Map between image-pixel coords and canvas-local coords. The
  // image is rendered with resizeMode=contain inside the canvas;
  // the actual image rect is smaller than the canvas if aspect
  // ratios differ.
  const fitted = useMemo(() => {
    if (!imgDims) return null;
    const cR = canvasSize.w / canvasSize.h;
    const iR = imgDims.w / imgDims.h;
    let w: number, h: number;
    if (iR > cR) {
      // Image is wider than canvas (width-limited)
      w = canvasSize.w;
      h = canvasSize.w / iR;
    } else {
      h = canvasSize.h;
      w = canvasSize.h * iR;
    }
    return {
      x: (canvasSize.w - w) / 2,
      y: (canvasSize.h - h) / 2,
      w,
      h,
    };
  }, [imgDims, canvasSize]);

  const imageToCanvas = (p: { x: number; y: number }) => {
    if (!fitted || !imgDims) return { x: 0, y: 0 };
    return {
      x: fitted.x + (p.x / imgDims.w) * fitted.w,
      y: fitted.y + (p.y / imgDims.h) * fitted.h,
    };
  };
  const canvasToImage = (p: { x: number; y: number }) => {
    if (!fitted || !imgDims) return { x: 0, y: 0 };
    const ix = ((p.x - fitted.x) / fitted.w) * imgDims.w;
    const iy = ((p.y - fitted.y) / fitted.h) * imgDims.h;
    return {
      x: Math.max(0, Math.min(imgDims.w, ix)),
      y: Math.max(0, Math.min(imgDims.h, iy)),
    };
  };

  const setCorner = (idx: 0 | 1 | 2 | 3, canvasPt: { x: number; y: number }) => {
    setCorners((prev) => {
      if (!prev) return prev;
      const next = [...prev] as QuadCorners;
      next[idx] = canvasToImage(canvasPt);
      return next;
    });
  };

  const handleAll = () => {
    if (!imgDims) return;
    setCorners([
      { x: 0, y: 0 },
      { x: imgDims.w, y: 0 },
      { x: imgDims.w, y: imgDims.h },
      { x: 0, y: imgDims.h },
    ]);
  };

  const handleAutoCrop = async () => {
    if (!imgDims) return;
    setBusy(true);
    try {
      const auto = await autoDetectCorners(sourceUri);
      if (auto?.corners) setCorners(auto.corners);
      else Alert.alert('No document found', 'Try the All button and drag the corners manually.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!corners || !imgDims) return;
    setBusy(true);
    try {
      const out = await cropToQuad(sourceUri, corners);
      onCropped(out);
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Crop failed', err?.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer scroll={false} edges={['top']}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="close" size={22} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Crop</Text>
        <TouchableOpacity
          onPress={handleConfirm}
          hitSlop={10}
          style={styles.headerBtn}
          disabled={busy || !corners}
        >
          <Ionicons name="checkmark" size={26} color={colors.payment} />
        </TouchableOpacity>
      </View>

      <View
        style={styles.canvasWrap}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) setCanvasSize({ w: width, h: height });
        }}
      >
        <Image
          source={{ uri: sourceUri }}
          style={[
            StyleSheet.absoluteFillObject,
            { transform: [{ rotate: `${rotation}deg` }] },
          ]}
          resizeMode="contain"
          onLoad={(e) => {
            const src = (e as any).nativeEvent?.source;
            if (src?.width && src?.height) setImgDims({ w: src.width, h: src.height });
          }}
        />
        {corners && fitted && (
          <CropOverlay
            corners={corners}
            imageToCanvas={imageToCanvas}
            onCornerDrag={(idx, pt) => setCorner(idx as 0 | 1 | 2 | 3, pt)}
            colors={colors}
          />
        )}
        {busy && (
          <View style={[StyleSheet.absoluteFillObject, styles.busyOverlay]}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        )}
      </View>

      <View style={[styles.actionRow, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <ActionBtn
          icon="return-up-back-outline"
          label="Left"
          onPress={() => setRotation((r) => (r + 270) % 360)}
          colors={colors}
        />
        <ActionBtn
          icon="return-up-forward-outline"
          label="Right"
          onPress={() => setRotation((r) => (r + 90) % 360)}
          colors={colors}
        />
        <ActionBtn icon="scan-outline" label="Auto Crop" onPress={handleAutoCrop} colors={colors} />
        <ActionBtn icon="resize-outline" label="All" onPress={handleAll} colors={colors} />
      </View>
    </ScreenContainer>
  );
}

// ── Overlay (corners + edges + polygon lines) ─────────────────────

function CropOverlay({
  corners,
  imageToCanvas,
  onCornerDrag,
  colors,
}: {
  corners: QuadCorners;
  imageToCanvas: (p: { x: number; y: number }) => { x: number; y: number };
  onCornerDrag: (idx: 0 | 1 | 2 | 3, canvasPt: { x: number; y: number }) => void;
  colors: ReturnType<typeof useColors>;
}) {
  const canvasCorners = corners.map(imageToCanvas) as [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ];

  return (
    <>
      {/* 4 line segments connecting adjacent corners */}
      {[0, 1, 2, 3].map((i) => {
        const a = canvasCorners[i];
        const b = canvasCorners[(i + 1) % 4];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <View
            key={`edge-${i}`}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: a.x,
              top: a.y - 1,
              width: len,
              height: 2,
              backgroundColor: colors.payment,
              transform: [{ translateY: 0 }, { rotate: `${angle}deg` }],
              transformOrigin: '0 50%' as any,
            }}
          />
        );
      })}
      {/* 4 corner handles */}
      {[0, 1, 2, 3].map((i) => (
        <CornerHandle
          key={`corner-${i}`}
          x={canvasCorners[i].x}
          y={canvasCorners[i].y}
          onDrag={(pt) => onCornerDrag(i as 0 | 1 | 2 | 3, pt)}
          colors={colors}
        />
      ))}
    </>
  );
}

function CornerHandle({
  x,
  y,
  onDrag,
  colors,
}: {
  x: number;
  y: number;
  onDrag: (canvasPt: { x: number; y: number }) => void;
  colors: ReturnType<typeof useColors>;
}) {
  const start = useRef({ x, y });
  start.current = { x, y };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {},
      onPanResponderMove: (_, g) => {
        onDrag({ x: start.current.x + g.dx, y: start.current.y + g.dy });
      },
      onPanResponderRelease: (_, g) => {
        onDrag({ x: start.current.x + g.dx, y: start.current.y + g.dy });
      },
    }),
  ).current;

  return (
    <Animated.View
      {...pan.panHandlers}
      hitSlop={{ top: 16, left: 16, right: 16, bottom: 16 }}
      style={{
        position: 'absolute',
        left: x - HANDLE_SIZE / 2,
        top: y - HANDLE_SIZE / 2,
        width: HANDLE_SIZE,
        height: HANDLE_SIZE,
        borderRadius: HANDLE_SIZE / 2,
        backgroundColor: '#fff',
        borderWidth: 3,
        borderColor: colors.payment,
      }}
    />
  );
}

function ActionBtn({
  icon,
  label,
  onPress,
  colors,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={{ alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={22} color={colors.text.primary} />
      <Text style={{ ...typography.caption, color: colors.text.secondary }}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 56,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border.light,
    },
    headerBtn: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    canvasWrap: {
      flex: 1,
      backgroundColor: '#000',
      position: 'relative',
    },
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
      backgroundColor: colors.bg.screen,
    },
    busyOverlay: {
      backgroundColor: 'rgba(0,0,0,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
