/**
 * Shrink a photo in the browser before it goes anywhere.
 *
 * A phone photo is 3–6 MB, and a Server Action body is capped at 4 MB
 * (next.config.ts), so two straight-off-the-camera photos already fail with "Body
 * exceeded". The AI doesn't need 12 megapixels to read a breaker label: ~1800px on
 * the long edge keeps handwriting legible at a few hundred KB. Browser-only (canvas).
 */
export type ShrunkImage = { blob: Blob; base64: string; mime: string; width: number; height: number };

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      // imageOrientation "from-image" applies the EXIF rotation, so a portrait
      // photo doesn't arrive sideways (and unreadable) at the model.
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> — e.g. a format createImageBitmap won't take */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("This photo couldn't be opened."));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    // Safe to revoke after load — the decoded pixels stay on the element.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result ?? "");
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.onerror = () => reject(r.error ?? new Error("Couldn't read the photo."));
    r.readAsDataURL(blob);
  });
}

export async function shrinkImage(file: Blob, maxEdge = 1800, quality = 0.8): Promise<ShrunkImage> {
  const { source, width, height, close } = await decode(file);
  try {
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("This browser can't prepare photos.");
    g.fillStyle = "#ffffff"; // transparent PNGs/SVGs flatten onto white, not black
    g.fillRect(0, 0, w, h);
    g.drawImage(source, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't prepare the photo."))), "image/jpeg", quality),
    );
    return { blob, base64: await blobToBase64(blob), mime: "image/jpeg", width: w, height: h };
  } finally {
    close?.();
  }
}

/**
 * Shrink a set of photos to fit one request. Tries the normal size first and steps
 * down only if the total is still too big — most sets never need the second pass.
 */
export async function shrinkForUpload(files: Blob[], budgetBytes = 3_200_000): Promise<ShrunkImage[]> {
  const passes: [number, number][] = [
    [1800, 0.8],
    [1400, 0.72],
    [1100, 0.65],
  ];
  let out: ShrunkImage[] = [];
  for (const [edge, q] of passes) {
    out = await Promise.all(files.map((f) => shrinkImage(f, edge, q)));
    // base64 is ~4/3 of the bytes, and that's what crosses the wire.
    const total = out.reduce((n, i) => n + i.base64.length, 0);
    if (total <= budgetBytes) return out;
  }
  return out;
}
