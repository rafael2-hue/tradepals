"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Sign on the screen — a finger on a phone, a pen on a tablet, the mouse on a desktop.
 * Each stroke hands back the signature as a PNG data URL (cropped to the ink, on
 * white), the format the phone app keeps in `signatures` (lib/cert-signature), or
 * null once it's cleared. A signature saved earlier shows as it is until it's cleared.
 *
 * The box is paper: white with dark ink in both themes, like the certificate it goes on.
 */

type Point = { x: number; y: number };
type Stroke = Point[];

/** The phone app's pen. */
const INK = "#0d0d0d";
const PEN = 2.4;

function draw(ctx: CanvasRenderingContext2D, strokes: Stroke[]) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = PEN;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  for (const s of strokes) {
    if (s.length === 1) {
      ctx.beginPath();
      ctx.arc(s[0].x, s[0].y, PEN / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // Through the midpoints, so the line is smooth rather than a run of straight bits.
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length - 1; i++) {
      ctx.quadraticCurveTo(s[i].x, s[i].y, (s[i].x + s[i + 1].x) / 2, (s[i].y + s[i + 1].y) / 2);
    }
    const end = s[s.length - 1];
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
}

function paint(canvas: HTMLCanvasElement | null, strokes: Stroke[]) {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx || !canvas.clientWidth) return;
  const k = canvas.width / canvas.clientWidth;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  draw(ctx, strokes);
}

/** The signature as a PNG, cropped to the ink at up to twice its size (about 10–30 KB).
 *  Null for next to nothing — a stray tap isn't a signature. */
function toPng(strokes: Stroke[]): string | null {
  let length = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    s.forEach((p, i) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      if (i) length += Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y);
    });
  }
  if (length < 16) return null;
  const pad = PEN * 2;
  const w = maxX - minX + pad * 2;
  const h = maxY - minY + pad * 2;
  const k = Math.min(2, 800 / w, 400 / h);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.ceil(w * k));
  out.height = Math.max(1, Math.ceil(h * k));
  const ctx = out.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.setTransform(k, 0, 0, k, (pad - minX) * k, (pad - minY) * k);
  draw(ctx, strokes);
  return out.toDataURL("image/png");
}

export default function SignaturePad({
  value,
  onChange,
  disabled = false,
  height = 168,
}: {
  /** The signature (a PNG data URL), or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  height?: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const active = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const frame = useRef(0);
  const [inked, setInked] = useState(false);
  const saved = !inked && value ? value : null;

  // The canvas matches its box at the screen's pixel density, and redraws when it resizes.
  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(box.clientWidth * dpr);
      canvas.height = Math.round(box.clientHeight * dpr);
      paint(canvas, strokes.current);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  function redraw() {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      paint(canvasRef.current, strokes.current);
    });
  }

  function at(e: { clientX: number; clientY: number }, box: DOMRect): Point {
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || saved || active.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke = [at(e, e.currentTarget.getBoundingClientRect())];
    strokes.current.push(stroke);
    active.current = { pointer: e.pointerId, stroke };
    redraw();
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const a = active.current;
    if (!a || a.pointer !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of all.length ? all : [e.nativeEvent]) a.stroke.push(at(ev, box));
    redraw();
  }

  function up(e: React.PointerEvent<HTMLCanvasElement>) {
    const a = active.current;
    if (!a || a.pointer !== e.pointerId) return;
    active.current = null;
    setInked(true);
    onChange(toPng(strokes.current));
  }

  function clear() {
    strokes.current = [];
    active.current = null;
    setInked(false);
    paint(canvasRef.current, strokes.current);
    onChange(null);
  }

  return (
    <div ref={boxRef} className="relative overflow-hidden rounded-lg border border-line bg-white" style={{ height }}>
      {/* Where to sign: a line near the foot, and a prompt until there's ink. */}
      <span aria-hidden className="pointer-events-none absolute bottom-[26%] left-5 right-5 border-b border-gray-300" />
      <span aria-hidden className="pointer-events-none absolute bottom-[26%] left-5 mb-1 text-[15px] leading-none text-gray-400">
        ×
      </span>
      {!inked && !saved ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[34%] text-center text-[13px] text-gray-400"
        >
          Sign here
        </span>
      ) : null}
      {saved ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data URL from this pad
        <img
          src={saved}
          alt="Your signature"
          className="pointer-events-none absolute inset-0 m-auto max-h-[78%] max-w-[86%] object-contain"
        />
      ) : null}
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="img"
        aria-label="Signature box. Sign with your finger, a pen or the mouse."
        className={`absolute inset-0 h-full w-full touch-none select-none ${
          saved || disabled ? "pointer-events-none" : "cursor-crosshair"
        }`}
      />
      {inked || saved ? (
        <button
          type="button"
          onClick={clear}
          disabled={disabled}
          className="absolute right-2 top-2 rounded-md px-2 py-1 text-[12.5px] font-medium text-gray-500 transition-colors hover:bg-black/5 hover:text-gray-900 disabled:opacity-50"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}
