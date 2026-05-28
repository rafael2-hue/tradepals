/**
 * SPT-340 follow-up — CertCameraScreen.
 *
 * Custom document-scanning camera: live preview + green polygon
 * overlay tracking the document as you frame it.
 *
 * Architecture:
 *   - <CameraImpl> is the real screen — only mounted when
 *     react-native-vision-camera + react-native-fast-opencv are
 *     available, so hooks are always called in the same order.
 *   - <Fallback> renders if any native dep is missing, OR if the
 *     device has no camera. Offers "Pick from Library" so the
 *     capture pipeline can still be exercised end-to-end.
 *   - Worklets.createRunOnJS bridges the frame processor's
 *     detected corners back to the React thread (throttled to
 *     ~150ms per update).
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';

const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;

type RouteParams = {
  onCaptured: (uri: string, detectedCorners?: { x: number; y: number }[]) => void;
};

// Optional native deps — required at module load, gated at render.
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

const VC_READY = !!(Camera && useCameraDevice && useCameraPermission);
const OPENCV_READY = !!(OpenCV && Worklets && useFrameProcessor);

export default function CertCameraScreen({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) {
  if (!VC_READY) {
    return <Fallback onCaptured={route.params.onCaptured} navigation={navigation} />;
  }
  return <CameraImpl route={route} navigation={navigation} />;
}

// ──────────────────────────────────────────────────────────────
// CameraImpl — vision-camera is guaranteed available here.
// ──────────────────────────────────────────────────────────────

function CameraImpl({ route, navigation }: { route: any; navigation: any }) {
  const { onCaptured } = route.params as RouteParams;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const cameraRef = useRef<any>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  const [corners, setCorners] = useState<
    { x: number; y: number }[] | null
  >(null);
  const frameSize = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  const device = useCameraDevice('back');
  const permission = useCameraPermission();

  useEffect(() => {
    if (!permission.hasPermission) permission.requestPermission?.();
  }, [permission]);

  const lastUpdate = useRef(0);
  const setCornersFromWorklet = useMemo(() => {
    if (!Worklets) return null;
    return Worklets.createRunOnJS(
      (c: { x: number; y: number }[] | null, fw: number, fh: number) => {
        const now = Date.now();
        if (now - lastUpdate.current < 150) return;
        lastUpdate.current = now;
        frameSize.current = { w: fw, h: fh };
        setCorners(c);
      },
    );
  }, []);

  // Always call useFrameProcessor (no conditional hook). When
  // OpenCV/Worklets aren't ready, the worklet body just returns.
  const frameProcessor = useFrameProcessor(
    (frame: any) => {
      'worklet';
      if (!OPENCV_READY || !setCornersFromWorklet) return;
      try {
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
        // bad frame — skip
      }
    },
    [setCornersFromWorklet],
  );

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
      onCaptured(uri, corners ?? undefined);
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Capture failed', err?.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  if (!permission.hasPermission) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackText}>
          Camera access is needed to scan certs.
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
    return <Fallback onCaptured={onCaptured} navigation={navigation} />;
  }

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
      {overlayCorners && overlayCorners.length === 4 && (
        <PolygonOverlay corners={overlayCorners} color="#39e0b3" />
      )}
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
    </View>
  );
}

// ──────────────────────────────────────────────────────────────
// Fallback — no camera available; pick a photo from library.
// ──────────────────────────────────────────────────────────────

function Fallback({
  onCaptured,
  navigation,
}: {
  onCaptured: RouteParams['onCaptured'];
  navigation: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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
      <Text style={styles.fallbackText}>No camera available.</Text>
      <TouchableOpacity onPress={pickFromLibrary} style={styles.fallbackBtn}>
        <Text style={styles.fallbackBtnText}>Pick from Library</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.fallbackBtnSecondary}>
        <Text style={styles.fallbackBtnSecondaryText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

// ──────────────────────────────────────────────────────────────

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
    root: { flex: 1, backgroundColor: '#000' },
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
  });
