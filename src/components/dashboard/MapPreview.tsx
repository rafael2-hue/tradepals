"use client";

import { useEffect, useState } from "react";
import { X } from "@/lib/icons";

/**
 * Job location map (WEB-215 Round 2). The header thumbnail is the single map on
 * the page; clicking it opens a larger map IN-APP (a lightbox), with the
 * Open-in-Maps buttons inside. Both images are Mapbox Static Images — no new dep.
 */
export default function MapPreview({
  thumbSrc,
  largeSrc,
  googleMapsUrl,
  appleMapsUrl,
  address,
}: {
  thumbSrc: string;
  largeSrc: string;
  googleMapsUrl: string;
  appleMapsUrl: string;
  address: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const MAPS_BTN =
    "rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="View location"
        aria-label="View location on map"
        className="block shrink-0"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbSrc}
          alt="Job location"
          className="h-24 w-32 rounded-xl border border-line object-cover transition-opacity hover:opacity-90"
        />
      </button>

      {open ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
          <div className="relative z-[91] flex w-full max-w-[760px] flex-col overflow-hidden rounded-2xl border border-line bg-canvas shadow-lift">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5">
              <p className="min-w-0 truncate text-[13px] font-medium text-ink">{address || "Job location"}</p>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={largeSrc} alt={`Map of ${address || "the job location"}`} className="max-h-[62vh] w-full object-cover" />
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-paper px-4 py-3">
              <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className={MAPS_BTN}>
                Open in Google Maps
              </a>
              <a href={appleMapsUrl} target="_blank" rel="noopener noreferrer" className={MAPS_BTN}>
                Open in Apple Maps
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
