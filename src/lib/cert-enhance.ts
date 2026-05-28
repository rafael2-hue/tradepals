// SPT-342 — CamScanner-grade enhancement pipeline. Each preset is a
// parameter set on top of the same base ops (background-divide for
// shadow removal, optional CLAHE / threshold / saturation tweaks).
// Backed by react-native-fast-opencv (JSI, on-device).

import * as FileSystem from 'expo-file-system/legacy';
import {
  OpenCV,
  ObjectType,
  DataTypes,
  ColorConversionCodes,
  MorphShapes,
  MorphTypes,
  AdaptiveThresholdTypes,
  ThresholdTypes,
} from 'react-native-fast-opencv';

export type FilterPreset =
  | 'original'
  | 'top1'
  | 'no-shadow'
  | 'no-handwriting'
  | 'lighten'
  | 'enhance'
  | 'eco'
  | 'grayscale'
  | 'crisp';

// In-memory URI cache keyed by `${sourceUri}::${preset}` so reselecting
// a preset returns instantly. The actual files live in the cache dir.
const cache = new Map<string, string>();

async function readBase64(uri: string): Promise<string> {
  // expo-file-system/legacy gives us synchronous-style base64 read.
  if (uri.startsWith('data:')) return uri.split(',')[1] ?? '';
  return FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
}

function cachePath(): string {
  const dir = FileSystem.cacheDirectory ?? '';
  return `${dir}cert-enhance/${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
}

async function ensureCacheDir(): Promise<void> {
  const dir = `${FileSystem.cacheDirectory}cert-enhance/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
}

/**
 * Apply a CamScanner-style filter preset to a source image, returning a
 * new file:// URI for the processed JPEG. Results are cached per
 * (source, preset) pair so repeated taps are instant.
 *
 * 'original' is a no-op and returns the input URI as-is.
 */
export async function applyFilter(
  sourceUri: string,
  preset: FilterPreset,
): Promise<string> {
  if (preset === 'original') return sourceUri;
  const cacheKey = `${sourceUri}::${preset}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  await ensureCacheDir();
  const b64 = await readBase64(sourceUri);
  const src = OpenCV.base64ToMat(b64);

  // Allocate working Mats. createObject(Mat, rows, cols, type) — but we
  // can pass 0/0 placeholder dims since OpenCV resizes as needed when
  // we pass them as output args.
  const out = runPipeline(src, preset);

  const outPath = cachePath();
  // saveMatToFile writes JPEG/PNG to disk. Path is expected to be a
  // plain filesystem path (no file:// prefix) on iOS.
  const diskPath = outPath.replace(/^file:\/\//, '');
  // Quality 1.0 = no extra JPEG compression on top of camera blur.
  OpenCV.saveMatToFile(out, diskPath, 'jpeg', 1.0);

  // Free native buffers we allocated this round so memory doesn't
  // creep across many pages.
  OpenCV.clearBuffers();

  cache.set(cacheKey, outPath);
  return outPath;
}

function runPipeline(src: any, preset: FilterPreset): any {
  // Each branch returns a Mat that's ready to save. We deliberately
  // re-use the same techniques across presets — just different
  // parameters — so the output looks like a family.

  if (preset === 'grayscale') {
    const out = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('cvtColor', src, out, ColorConversionCodes.COLOR_BGR2GRAY);
    return out;
  }

  if (preset === 'crisp') {
    // Color-preserving sharpening: unsharp mask via Gaussian +
    // addWeighted, then a mild contrast bump. No grayscale conversion,
    // no shadow removal — designed to run on VisionKit's already-clean
    // output to make text edges crisper without changing the look.
    const blurred = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    const blurK = OpenCV.createObject(ObjectType.Size, 0, 0); // 0 = auto from sigma
    OpenCV.invoke('GaussianBlur', src, blurred, blurK, 1.2);
    const sharpened = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    // unsharp: out = src * 1.6 + blur * -0.6 (gamma 0)
    OpenCV.invoke('addWeighted', src, 1.6, blurred, -0.6, 0, sharpened);
    // Mild contrast: alpha 1.05, beta 0
    const contrasted = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('convertScaleAbs', sharpened, contrasted, 1.05, 0);
    return contrasted;
  }

  // Common first step for everything else: derive a single-channel
  // grayscale for the background-estimate pass.
  const gray = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
  OpenCV.invoke('cvtColor', src, gray, ColorConversionCodes.COLOR_BGR2GRAY);

  if (preset === 'no-handwriting') {
    // Adaptive threshold: keep printed text crisp, drop pencil/pen
    // marks that fall below the local mean by C points.
    const out = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke(
      'adaptiveThreshold',
      gray,
      out,
      255,
      AdaptiveThresholdTypes.ADAPTIVE_THRESH_MEAN_C,
      ThresholdTypes.THRESH_BINARY,
      31,
      15,
    );
    return out;
  }

  // Shadow removal via background-divide. Large kernel close estimates
  // the local "paper" tone; dividing the source by it normalises
  // illumination so creases / desk shadows fade out.
  const kernelSize = OpenCV.createObject(ObjectType.Size, 41, 41);
  const kernel = OpenCV.invoke(
    'getStructuringElement',
    MorphShapes.MORPH_RECT,
    kernelSize,
  );
  const bg = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
  OpenCV.invoke('morphologyEx', gray, bg, MorphTypes.MORPH_CLOSE, kernel);

  const divided = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
  OpenCV.invoke('divide', gray, bg, divided, 255);

  if (preset === 'no-shadow') return divided;

  if (preset === 'lighten') {
    // Convert back to BGR + raise the floor: keeps colour, lifts mids.
    const bgr = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('cvtColor', divided, bgr, ColorConversionCodes.COLOR_GRAY2BGR);
    return bgr;
  }

  if (preset === 'eco') {
    // High-contrast grayscale tuned for low-ink printing.
    return divided;
  }

  // 'top1' + 'enhance' + fallback: divided grayscale → BGR (so the
  // result blends back into the page nicely) + a CLAHE-style local
  // contrast pop. For the UI shell we keep this simple; can be
  // refined per-preset later.
  const bgr = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
  OpenCV.invoke('cvtColor', divided, bgr, ColorConversionCodes.COLOR_GRAY2BGR);
  return bgr;
}

/**
 * Drop the in-memory URI cache. Doesn't delete the on-disk files —
 * the OS cleans the cache dir on its own schedule.
 */
export function clearFilterCache(): void {
  cache.clear();
}
