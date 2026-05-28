/**
 * SPT-340 follow-up — CertCameraScreen.
 *
 * Custom document-scanning camera, built on react-native-vision-camera
 * + react-native-fast-opencv. Replaces both the iOS VisionKit scanner
 * (react-native-document-scanner-plugin) — which was failing to surface
 * its UI in the user's builds — and the plain ImagePicker fallback,
 * which is just Apple's stock Photos camera and gives us zero control.
 *
 * Architecture:
 *   - Camera preview (full screen)
 *   - useFrameProcessor runs in a worklets-core worklet thread,
 *     throttled to ~6fps. Each tick converts the frame's BGRA buffer
 *     to a Mat, runs the same Canny → dilate → findContours →
 *     approxPolyDP pipeline that powers autoDetectCorners, and posts
 *     the detected 4 corners back to the JS thread via Worklets.createRunOnJS.
 *   - JS thread holds the corner state; an absolutely-positioned
 *     overlay redraws the green polygon as corners change.
 *   - Capture button calls camera.current.takePhoto(), then this
 *     screen navigates back to its caller with { uri, detectedCorners }.
 *     Caller (ScanCertScreen) feeds the URI into the existing pipeline
 *     which opens CertCropScreen — pre-populated with the corners we
 *     last saw in the preview.
 *
 * Falls back gracefully if vision-camera or fast-opencv didn't link
 * in this build — shows a message instead of crashing.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;

type RouteParams = {
  onCaptured: (uri: string, detectedCorners?: { x: number; y: number }[]) => void;
};

// Optional native deps — wrapped in try/require so the screen can be
// imported in builds where they aren't linked.
let Camera: any = null;
let useCameraDevice: any = null;
let useCameraPermission: any = null;
let useFrameProcessor: any = null;
try {
  const vc = require('react-native-vision-camera');
  Camera = vc.Camera;
  useCameraDevice = vc.useCameraDevice;
  useCameraPermission = vc.useCameraPermission;
  useFrameProcessor = vc.useFrameProcessor;
} catch (e) {
  console.log('[CertCamera] react-native-vision-camera not available in this build');
}

let OpenCV: any = null;
let ObjectType: any = null;
let DataTypes: any = null;
let CC: any = null;
let CAM: any = null;
let RM: any = null;
let MS: any = null;
let BT: any = null;
try {
  const fo = require('react-native-fast-opencv');
  OpenCV = fo.OpenCV;
  ObjectType = fo.ObjectType;
  DataTypes = fo.DataTypes;
  CC = fo.ColorConversionCodes;
  CAM = fo.ContourApproximationModes;
  RM = fo.RetrievalModes;
  MS = fo.MorphShapes;
  BT = fo.BorderTypes;
} catch (e) {
  console.log('[CertCamera] react-native-fast-opencv not available in this build');
}

let Worklets: any = null;
try {
  Worklets = require('react-native-worklets-core').Worklets;
} catch (e) {
  console.log('[CertCamera] react-native-worklets-core not available in this build');
}

export default function CertCameraScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  const { onCaptured } = route.params as RouteParams;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const cameraRef = useRef<any>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  // Detected polygon in PREVIEW-LOCAL coords (the screen rect).
  const [corners, setCorners] = useState<
    { x: number; y: number }[] | null
  >(null);
  // Frame dims (the size of the buffer the processor sees) — used to
  // scale detected corners into screen-local coords before drawing.
  const frameSize = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  const hasVisionCamera = !!Camera;
  const hasOpenCV = !!OpenCV;
  const hasWorklets = !!Worklets;
  const device = useCameraDevice ? useCameraDevice('back') : null;
  const permission = useCameraPermission ? useCameraPermission() : { hasPermission: false };

  useEffect(() => {
    if (hasVisionCamera && permission && !permission.hasPermission) {
      permission.requestPermission?.();
    }
  }, [hasVisionCamera, permission]);

  // Bridge from worklet → JS. Throttle so we don't spam React renders.
  const lastUpdate = useRef(0);
  const setCornersFromWorklet = useMemo(() => {
    if (!Worklets) return null;
    return Worklets.createRunOnJS(
      (
        c: { x: number; y: number }[] | null,
        fw: number,
        fh: number,
      ) => {
        const now = Date.now();
        if (now - lastUpdate.current < 150) return;
        lastUpdate.current = now;
        frameSize.current = { w: fw, h: fh };
        setCorners(c);
      },
    );
  }, []);

  const frameProcessor =
    useFrameProcessor && hasOpenCV && setCornersFromWorklet
      ? useFrameProcessor(
          (frame: any) => {
            'worklet';
            try {
              // Vision Camera passes BGRA frames on iOS by default.
              const buf = frame.toArrayBuffer();
              const u8 = new Uint8Array(buf);
              const fw = frame.width;
              const fh = frame.height;
              const src = OpenCV.frameBufferToMat(fh, fw, 4, u8);

              const gray = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
              OpenCV.invoke('cvtColor', src, gray, CC.COLOR_BGRA2GRAY);

              const blurred = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
              const k = OpenCV.createObject(ObjectType.Size, 5, 5);
              OpenCV.invoke('GaussianBlur', gray, blurred, k, 0);

              const edges = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
              OpenCV.invoke('Canny', blurred, edges, 50, 150);

              const dKernel = OpenCV.invoke(
                'getStructuringElement',
                MS.MORPH_RECT,
                OpenCV.createObject(ObjectType.Size, 3, 3),
              );
              const dilated = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
              const anchor = OpenCV.createObject(ObjectType.Point, -1, -1);
              const black = OpenCV.createObject(ObjectType.Scalar, 0, 0, 0, 0);
              OpenCV.invoke(
                'dilate',
                edges,
                dilated,
                dKernel,
                anchor,
                2,
                BT.BORDER_CONSTANT,
                black,
              );

              const contours = OpenCV.createObject(ObjectType.PointVectorOfVectors);
              OpenCV.invoke('findContours', dilated, contours, RM.RETR_LIST, CAM.CHAIN_APPROX_SIMPLE);

              const list = OpenCV.toJSValue(contours).array;
              const minArea = fw * fh * 0.15;
              let bestArea = 0;
              let best: { x: number; y: number }[] | null = null;
              for (let i = 0; i < list.length; i++) {
                const c = OpenCV.copyObjectFromVector(contours, i);
                const peri = OpenCV.invoke('arcLength', c, true).value;
                if (peri < 100) continue;
                const approx = OpenCV.createObject(ObjectType.PointVector);
                OpenCV.invoke('approxPolyDP', c, approx, 0.02 * peri, true);
                const pts = OpenCV.toJSValue(approx).array;
                if (pts.length !== 4) continue;
                let a = 0;
                for (let j = 0; j < 4; j++) {
                  const p = pts[j];
                  const q = pts[(j + 1) % 4];
                  a += p.x * q.y - q.x * p.y;
                }
                a = Math.abs(a) / 2;
                if (a > bestArea && a > minArea) {
                  bestArea = a;
                  best = pts;
                }
              }
              OpenCV.clearBuffers();
              setCornersFromWorklet(best, fw, fh);
            } catch (e) {
              // swallow — bad frame, next one'll work
            }
          },
          [setCornersFromWorklet],
        )
      : undefined;

  const handleCapture = async () => {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash,
        qualityPrioritization: 'quality',
        enableShutterSound: false,
      });
      const uri = photo?.path ? `file://${photo.path}` : null;
      if (!uri) throw new Error('No photo path returned');
      // Pass any corners we last detected. Caller can pre-populate
      // them when it opens the crop screen (in image-pixel coords:
      // the photo is at a much higher res than the frame, but the
      // ratios are the same — caller scales if needed).
      onCaptured(uri, corners ?? undefined);
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Capture failed', err?.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────

  if (!hasVisionCamera) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackText}>
          Camera not available in this build. Rebuild the dev client to enable scanning.
        </Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.fallbackBtn}>
          <Text style={styles.fallbackBtnText}>Close</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!permission?.hasPermission) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackText}>
          Camera access is needed to scan certs. Tap below to allow.
        </Text>
        <TouchableOpacity
          onPress={async () => {
            const granted = await permission.requestPermission?.();
            if (!granted) Linking.openSettings();
          }}
          style={styles.fallbackBtn}
        >
          <Text style={styles.fallbackBtnText}>Grant access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    // iOS Simulator has no camera hardware; vision-camera returns
    // null for the device. Give a clear message + a "Pick from
    // Library" escape hatch so the sim can still exercise the
    // capture pipeline by picking a stored photo.
    const pickFromLibrary = async () => {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
      });
      if (r.canceled || !r.assets?.[0]) return;
      onCaptured(r.assets[0].uri);
      navigation.goBack();
    };
    return (
      <View style={styles.fallback}>
        <Ionicons name="camera-outline" size={48} color="#fff" />
        <Text style={styles.fallbackText}>
          No camera available.
          {'\n'}
          {Platform.OS === 'ios' ? 'You\'re probably running in the iOS Simulator — pick a photo from the library instead.' : 'Pick a photo from the library instead.'}
        </Text>
        <TouchableOpacity onPress={pickFromLibrary} style={styles.fallbackBtn}>
          <Text style={styles.fallbackBtnText}>Pick from Library</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.fallbackBtnSecondary}>
          <Text style={styles.fallbackBtnSecondaryText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Scale detected corners (frame-buffer coords) into preview-local
  // (screen) coords. The preview is full-screen with cover-fit, so
  // x → screenW * (x / frameW), y similarly. Roughly correct unless
  // the camera's natural aspect doesn't match the screen.
  const overlayCorners = corners?.map((p) => ({
    x: (p.x / Math.max(1, frameSize.current.w)) * SCREEN_W,
    y: (p.y / Math.max(1, frameSize.current.h)) * SCREEN_H,
  }));

  return (
    <View style={styles.root}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFillObject}
        device={device}
        isActive={true}
        photo={true}
        frameProcessor={frameProcessor}
      />

      {/* Live polygon overlay — only renders when we have a 4-corner
          detection. Drawn with absolute-positioned rotated Views so
          we don't need react-native-svg. */}
      {overlayCorners && overlayCorners.length === 4 && (
        <PolygonOverlay corners={overlayCorners} color="#39e0b3" />
      )}

      {/* Top chrome — close + flash */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          onPress={() => setFlash((f) => (f === 'off' ? 'on' : 'off'))}
          hitSlop={10}
          style={styles.iconBtn}
        >
          <Ionicons name={flash === 'on' ? 'flash' : 'flash-off'} size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Bottom chrome — capture button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.lg }]}>
        <TouchableOpacity
          onPress={handleCapture}
          disabled={busy}
          activeOpacity={0.7}
          style={styles.captureBtnOuter}
        >
          <View style={styles.captureBtnInner}>
            {busy ? <ActivityIndicator color="#000" /> : null}
          </View>
        </TouchableOpacity>
      </View>

      {/* Fallback notice if OpenCV didn't link */}
      {!hasOpenCV || !hasWorklets ? (
        <View style={styles.detectionNotice}>
          <Text style={styles.detectionNoticeText}>
            Live edge detection unavailable — tap shutter to capture, then crop manually.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function PolygonOverlay({
  corners,
  color,
}: {
  corners: { x: number; y: number }[];
  color: string;
}) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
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
              top: a.y - 2,
              width: len,
              height: 4,
              backgroundColor: color,
              borderRadius: 2,
              transform: [{ rotate: `${angle}deg` }],
              transformOrigin: '0 50%' as any,
              opacity: 0.85,
            }}
          />
        );
      })}
      {corners.map((p, i) => (
        <View
          key={`corner-${i}`}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: p.x - 8,
            top: p.y - 8,
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: '#fff',
            borderWidth: 3,
            borderColor: color,
          }}
        />
      ))}
    </>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: '#000',
    },
    topBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(0,0,0,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    bottomBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
      paddingTop: spacing.lg,
    },
    captureBtnOuter: {
      width: 80,
      height: 80,
      borderRadius: 40,
      borderWidth: 4,
      borderColor: '#39e0b3',
      alignItems: 'center',
      justifyContent: 'center',
    },
    captureBtnInner: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
    },
    fallback: {
      flex: 1,
      backgroundColor: '#000',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
    },
    fallbackText: {
      ...typography.body,
      color: '#fff',
      textAlign: 'center',
      marginVertical: spacing.lg,
    },
    fallbackBtn: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xl,
      borderRadius: 24,
      backgroundColor: colors.payment,
      marginBottom: spacing.md,
    },
    fallbackBtnText: {
      ...typography.label,
      color: '#fff',
    },
    fallbackBtnSecondary: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
    },
    fallbackBtnSecondaryText: {
      ...typography.label,
      color: 'rgba(255,255,255,0.7)',
    },
    detectionNotice: {
      position: 'absolute',
      top: '50%',
      left: spacing.xl,
      right: spacing.xl,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: 8,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    detectionNoticeText: {
      ...typography.caption,
      color: '#fff',
      textAlign: 'center',
    },
  });
