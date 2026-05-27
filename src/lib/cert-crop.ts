// SPT-340 follow-up — quad-crop tooling (CamScanner-style).
//
// Two operations:
//   - autoDetectCorners: best-effort document-edge detection so the
//     user starts with a polygon roughly aligned to the paper. v1
//     uses the bounding rect of the largest Canny-edge contour;
//     refined edge-perspective detection comes later.
//   - cropToQuad: perspective-correct a user polygon into a flat
//     rectangle (the actual "Crop" action).

import * as FileSystem from 'expo-file-system/legacy';
import {
  OpenCV,
  ObjectType,
  DataTypes,
  ColorConversionCodes,
  ContourApproximationModes,
  RetrievalModes,
  InterpolationFlags,
  BorderTypes,
  DecompTypes,
} from 'react-native-fast-opencv';

export type Corner = { x: number; y: number };
export type QuadCorners = [Corner, Corner, Corner, Corner];

async function readBase64(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri.split(',')[1] ?? '';
  return FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
}

async function ensureCacheDir(): Promise<string> {
  const dir = `${FileSystem.cacheDirectory}cert-crop/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

/**
 * Best-effort auto-detection of the document's 4 corners. Returns
 * the corners in image-pixel coords ordered TL, TR, BR, BL plus the
 * source image dims. Returns null if no plausible document is found
 * — caller should fall back to a full-frame rectangle.
 */
export async function autoDetectCorners(uri: string): Promise<{
  corners: QuadCorners;
  imageW: number;
  imageH: number;
} | null> {
  try {
    const b64 = await readBase64(uri);
    const src = OpenCV.base64ToMat(b64);
    const buf = OpenCV.matToBuffer(src, 'uint8');
    const imageW = buf.cols;
    const imageH = buf.rows;

    const gray = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('cvtColor', src, gray, ColorConversionCodes.COLOR_BGR2GRAY);

    const blurred = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    const kSize = OpenCV.createObject(ObjectType.Size, 5, 5);
    OpenCV.invoke('GaussianBlur', gray, blurred, kSize, 0);

    const edges = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('Canny', blurred, edges, 75, 200);

    const contours = OpenCV.createObject(ObjectType.PointVectorOfVectors);
    OpenCV.invoke(
      'findContours',
      edges,
      contours,
      RetrievalModes.RETR_LIST,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    // Pull all contours into JS, score by bounding-box area, keep
    // the largest one that covers ≥15% of the frame. This is a
    // bounding-rect approximation — good for flat docs on contrast
    // backgrounds; refined polygon detection is a follow-up.
    const contourList = OpenCV.toJSValue(contours).array;
    OpenCV.clearBuffers();
    if (!contourList?.length) return null;

    const minArea = imageW * imageH * 0.15;
    let bestArea = 0;
    let best: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
    for (const points of contourList) {
      if (!points || points.length < 4) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const area = (maxX - minX) * (maxY - minY);
      if (area > bestArea && area > minArea) {
        bestArea = area;
        best = { minX, maxX, minY, maxY };
      }
    }
    if (!best) return null;
    return {
      corners: [
        { x: best.minX, y: best.minY },
        { x: best.maxX, y: best.minY },
        { x: best.maxX, y: best.maxY },
        { x: best.minX, y: best.maxY },
      ],
      imageW,
      imageH,
    };
  } catch (err: any) {
    console.warn('[cert-crop] autoDetectCorners failed:', err?.message);
    return null;
  }
}

/**
 * Perspective-correct a user polygon (in image-pixel coords) into a
 * flat rectangle. Output dimensions are max of opposing edges so we
 * don't lose resolution. Saves a JPEG to the cache dir, returns
 * file:// URI.
 */
export async function cropToQuad(uri: string, corners: QuadCorners): Promise<string> {
  const b64 = await readBase64(uri);
  const src = OpenCV.base64ToMat(b64);

  const [tl, tr, br, bl] = corners;
  const widthTop = dist(tl, tr);
  const widthBot = dist(bl, br);
  const heightL = dist(tl, bl);
  const heightR = dist(tr, br);
  const outW = Math.max(1, Math.round(Math.max(widthTop, widthBot)));
  const outH = Math.max(1, Math.round(Math.max(heightL, heightR)));

  // Build src + dst PointVectors of 4 corners each.
  const srcPv = OpenCV.createObject(ObjectType.PointVector);
  const dstPv = OpenCV.createObject(ObjectType.PointVector);
  const addPoints = (pv: any, pts: { x: number; y: number }[]) => {
    for (const p of pts) {
      const pt = OpenCV.createObject(ObjectType.Point, Math.round(p.x), Math.round(p.y));
      OpenCV.addObjectToVector(pv, pt);
    }
  };
  addPoints(srcPv, [tl, tr, br, bl]);
  addPoints(dstPv, [
    { x: 0, y: 0 },
    { x: outW, y: 0 },
    { x: outW, y: outH },
    { x: 0, y: outH },
  ]);

  const M = OpenCV.invoke('getPerspectiveTransform', srcPv, dstPv, DecompTypes.DECOMP_LU);

  const dst = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
  const dsize = OpenCV.createObject(ObjectType.Size, outW, outH);
  const white = OpenCV.createObject(ObjectType.Scalar, 255, 255, 255, 255);
  OpenCV.invoke(
    'warpPerspective',
    src,
    dst,
    M,
    dsize,
    InterpolationFlags.INTER_LINEAR,
    BorderTypes.BORDER_CONSTANT,
    white,
  );

  const dir = await ensureCacheDir();
  const outPath = `${dir}crop_${Date.now()}.jpg`;
  const diskPath = outPath.replace(/^file:\/\//, '');
  OpenCV.saveMatToFile(dst, diskPath, 'jpeg', 0.92);
  OpenCV.clearBuffers();

  return outPath;
}

function dist(a: Corner, b: Corner): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}
