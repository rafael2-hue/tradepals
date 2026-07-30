"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Recording indicator (WEB) — a small, stretched black pill that replaces the old
 * "Recording… tap to stop & fill" text + the default loading spinner.
 *
 *   • while RECORDING → a live mic waveform scrolls inside the pill (real audio
 *     movement, driven by an AnalyserNode off the capture stream).
 *   • while PROCESSING → the three-dot bounce animation plays inside the same pill,
 *     instead of a spinner.
 *
 * The pill uses `bg-ink` + `text-paper` so it reads black-on-light and inverts
 * correctly in dark mode (design rule #14); the waveform/dots inherit `currentColor`
 * (= paper), and the shape uses the shared near-square radius (rule #8 — the
 * Record-voice pill is called out there specifically), not `rounded-full`.
 */

/** Three bouncing dots (shadcn "MessageLoading"), sized to sit inside the pill. */
export function MessageLoading({ className }: { className?: string }) {
  return (
    <svg
      width="24"
      height="12"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <circle cx="4" cy="12" r="2" fill="currentColor">
        <animate
          id="spinner_qFRN"
          begin="0;spinner_OcgL.end+0.25s"
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
      <circle cx="12" cy="12" r="2" fill="currentColor">
        <animate
          begin="spinner_qFRN.begin+0.1s"
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
      <circle cx="20" cy="12" r="2" fill="currentColor">
        <animate
          id="spinner_OcgL"
          begin="spinner_qFRN.begin+0.2s"
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
    </svg>
  );
}

/**
 * Live scrolling waveform painted on a canvas from the mic stream. Bars use the
 * element's computed `color` (currentColor) so theming just works.
 */
function LiveWaveform({ stream, className }: { stream: MediaStream | null; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stream) return;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    const timeData = new Uint8Array(analyser.fftSize);

    const BARS = 22;
    const history = new Array(BARS).fill(0);
    const ctx2d = canvas.getContext("2d");
    let raf = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!ctx2d) return;

      // Size the backing store to the element (retina-crisp) once we know its box.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 72;
      const h = canvas.clientHeight || 18;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      // RMS level of the current frame (0..1), scaled up so quiet speech still moves.
      analyser.getByteTimeDomainData(timeData);
      let sum = 0;
      for (let i = 0; i < timeData.length; i++) {
        const v = (timeData[i] - 128) / 128;
        sum += v * v;
      }
      const level = Math.min(1, Math.sqrt(sum / timeData.length) * 3.2);
      history.push(level);
      history.shift();

      const W = canvas.width;
      const H = canvas.height;
      ctx2d.clearRect(0, 0, W, H);
      ctx2d.fillStyle = getComputedStyle(canvas).color || "#ffffff";
      const slot = W / BARS;
      const barW = Math.max(1.4 * dpr, slot * 0.42);
      const minH = 1.6 * dpr;
      for (let i = 0; i < BARS; i++) {
        const bh = Math.max(minH, history[i] * (H - minH));
        const x = i * slot + (slot - barW) / 2;
        const y = (H - bh) / 2;
        const r = barW / 2;
        ctx2d.beginPath();
        // rounded bar
        ctx2d.moveTo(x + r, y);
        ctx2d.arcTo(x + barW, y, x + barW, y + bh, r);
        ctx2d.arcTo(x + barW, y + bh, x, y + bh, r);
        ctx2d.arcTo(x, y + bh, x, y, r);
        ctx2d.arcTo(x, y, x + barW, y, r);
        ctx2d.closePath();
        ctx2d.fill();
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      try {
        source.disconnect();
        analyser.disconnect();
      } catch {
        /* already torn down */
      }
      void audioCtx.close();
    };
  }, [stream]);

  return <canvas ref={canvasRef} className={cn("h-[18px] w-[72px] text-paper", className)} />;
}

/**
 * The black pill itself. Pass the live `stream` while recording and `processing`
 * once the audio is being transcribed. Optionally wrap the whole thing as a button
 * (recording → click stops) via `onClick`.
 */
export function RecordingPill({
  stream,
  processing,
  onClick,
  title,
  className,
}: {
  stream: MediaStream | null;
  processing?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
}) {
  const base = cn(
    "inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md bg-ink px-2.5 text-paper shadow-button",
    className,
  );
  const inner = processing ? (
    <MessageLoading className="text-paper" />
  ) : (
    <LiveWaveform stream={stream} />
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={processing}
        title={title}
        aria-label={title}
        className={cn(base, "transition-opacity hover:opacity-90 disabled:opacity-100")}
      >
        {inner}
      </button>
    );
  }
  return (
    <span className={base} title={title} aria-label={title}>
      {inner}
    </span>
  );
}
