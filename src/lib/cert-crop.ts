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
  MorphShapes,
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
 * Auto-detect the document's 4 corners with the classic OpenCV
 * scanner pipeline:
 *   downsample → grayscale → blur → Canny → dilate → findContours
 *   → approxPolyDP each → keep largest 4-vertex polygon covering
 *   >= 15% of the frame → order TL/TR/BR/BL.
 *
 * Coords are returned in **original-image pixel space** (the
 * downsample is purely for processing speed; we scale back up at
 * the end). Returns null if no plausible quadrilateral is found.
 */
export async function autoDetectCorners(uri: string): Promise<{
  corners: QuadCorners;
  imageW: number;
  imageH: number;
} | null> {
  try {
    const b64 = await readBase64(uri);
    const src = OpenCV.base64ToMat(b64);
    const srcBuf = OpenCV.matToBuffer(src, 'uint8');
    const imageW = srcBuf.cols;
    const imageH = srcBuf.rows;

    // Downsample for speed. 800px long-edge keeps detection fast
    // (<200ms) without losing the edges we care about. Scale all
    // detected corners back up at the end.
    const MAX_DIM = 800;
    const scale = Math.min(1, MAX_DIM / Math.max(imageW, imageH));
    const procW = Math.max(1, Math.round(imageW * scale));
    const procH = Math.max(1, Math.round(imageH * scale));
    const proc = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    const procSize = OpenCV.createObject(ObjectType.Size, procW, procH);
    OpenCV.invoke('resize', src, proc, procSize, 0, 0, InterpolationFlags.INTER_AREA);

    const gray = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('cvtColor', proc, gray, ColorConversionCodes.COLOR_BGR2GRAY);

    const blurred = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    const kSize = OpenCV.createObject(ObjectType.Size, 5, 5);
    OpenCV.invoke('GaussianBlur', gray, blurred, kSize, 0);

    const edges = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    OpenCV.invoke('Canny', blurred, edges, 50, 150);

    // Close small gaps in the edge map so a slightly broken
    // rectangle still becomes a single contour.
    const dilateKernel = OpenCV.invoke(
      'getStructuringElement',
      MorphShapes.MORPH_RECT,
      OpenCV.createObject(ObjectType.Size, 3, 3),
    );
    const dilated = OpenCV.createObject(ObjectType.Mat, 0, 0, DataTypes.CV_8U);
    const anchor = OpenCV.createObject(ObjectType.Point, -1, -1);
    const black = OpenCV.createObject(ObjectType.Scalar, 0, 0, 0, 0);
    OpenCV.invoke(
      'dilate',
      edges,
      dilated,
      dilateKernel,
      anchor,
      2,
      BorderTypes.BORDER_CONSTANT,
      black,
    );

    const contours = OpenCV.createObject(ObjectType.PointVectorOfVectors);
    OpenCV.invoke(
      'findContours',
      dilated,
      contours,
      RetrievalModes.RETR_LIST,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    const contourList = OpenCV.toJSValue(contours).array;
    // Looser threshold (8% of frame) so cert detection survives
    // textured backgrounds + non-flat shots.
    const minArea = procW * procH * 0.08;

    // Pass 1: look for a 4-vertex polygon (true tilted quad). Try
    // increasing approxPolyDP epsilons so a slightly noisy edge
    // still simplifies to 4 corners.
    let bestArea = 0;
    let bestQuad: { x: number; y: number }[] | null = null;
    // Also track the largest contour's bounding box as a fallback
    // in case no quad qualifies.
    let bestBboxArea = 0;
    let bestBbox: { x: number; y: number }[] | null = null;

    for (let i = 0; i < contourList.length; i++) {
      const contour = OpenCV.copyObjectFromVector(contours, i);
      const perimeter = OpenCV.invoke('arcLength', contour, true).value;
      if (perimeter < 60) continue;

      // Bounding box of this contour (for fallback). Cheaper than
      // polygon approximation.
      const pts0 = OpenCV.toJSValue(contour).array;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts0) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const bboxArea = (maxX - minX) * (maxY - minY);
      if (bboxArea > bestBboxArea && bboxArea > minArea) {
        bestBboxArea = bboxArea;
        bestBbox = [
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ];
      }

      // Try several epsilons — strict, loose, looser — so we accept
      // contours whose edges are slightly noisy without falling
      // back to a bbox immediately.
      for (const epsMul of [0.02, 0.03, 0.04]) {
        const approx = OpenCV.createObject(ObjectType.PointVector);
        OpenCV.invoke('approxPolyDP', contour, approx, epsMul * perimeter, true);
        const pts = OpenCV.toJSValue(approx).array;
        if (pts.length !== 4) continue;
        const a = polyArea(pts);
        if (a > bestArea && a > minArea) {
          bestArea = a;
          bestQuad = pts;
        }
        break; // got 4 verts at this epsilon, stop trying looser
      }
    }

    OpenCV.clearBuffers();

    // Prefer a real quad; if nothing qualified, fall back to the
    // largest contour's bounding box. Better to crop the wrong way
    // than to skip cropping entirely (which leaves the wood floor
    // in the final image).
    const chosen = bestQuad ?? bestBbox;
    if (!chosen) return null;

    // Scale back up to original-image coords and re-order corners.
    const inv = 1 / scale;
    const scaledQuad = chosen.map((p) => ({
      x: p.x * inv,
      y: p.y * inv,
    }));
    return {
      corners: orderCorners(scaledQuad),
      imageW,
      imageH,
    };
  } catch (err: any) {
    console.warn('[cert-crop] autoDetectCorners failed:', err?.message);
    return null;
  }
}

// Shoelace formula — unsigned polygon area.
function polyArea(points: { x: number; y: number }[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    a += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(a) / 2;
}

// Re-order 4 arbitrary points into TL, TR, BR, BL by sum + diff
// of coords. Works for any reasonably-axis-aligned quadrilateral.
function orderCorners(points: { x: number; y: number }[]): QuadCorners {
  const tagged = points.map((p) => ({ ...p, s: p.x + p.y, d: p.y - p.x }));
  const tl = tagged.reduce((a, b) => (a.s < b.s ? a : b));
  const br = tagged.reduce((a, b) => (a.s > b.s ? a : b));
  const tr = tagged.reduce((a, b) => (a.d < b.d ? a : b));
  const bl = tagged.reduce((a, b) => (a.d > b.d ? a : b));
  return [
    { x: tl.x, y: tl.y },
    { x: tr.x, y: tr.y },
    { x: br.x, y: br.y },
    { x: bl.x, y: bl.y },
  ];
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
