"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import { useCallback, useRef, useState } from "react";
import Map, { Marker, NavigationControl, type MapRef } from "react-map-gl/mapbox";
import { Rnd } from "react-rnd";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

// Default ~10% bigger than the old 128×96 static thumbnail (WEB-215 Round 2).
const DEFAULT_W = 144;
const DEFAULT_H = 108;

export type JobMapProps = {
  lat: number;
  lng: number;
  address: string;
  googleMapsUrl: string;
  appleMapsUrl: string;
};

/**
 * Interactive, drag-to-resize job-location map (WEB-215 Round 2). A real
 * react-map-gl/mapbox map (pan by dragging inside), wrapped in a react-rnd
 * container with an edge handle so it expands in place — resizing IS the expand,
 * there's no modal. Open-in-Maps controls deep-link by street address.
 */
export default function JobMapInner({ lat, lng, address, googleMapsUrl, appleMapsUrl }: JobMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [size, setSize] = useState({ width: DEFAULT_W, height: DEFAULT_H });

  const syncSize = useCallback((el: HTMLElement) => {
    setSize({ width: el.offsetWidth, height: el.offsetHeight });
    // Let mapbox reflow to the new container size.
    mapRef.current?.resize();
  }, []);

  if (!TOKEN) return null;

  const MAPS_BTN =
    "rounded-md border border-line bg-paper/95 px-2 py-0.5 text-[11px] font-medium text-ink shadow-button backdrop-blur-sm transition-colors hover:bg-canvas";

  return (
    // Reserves layout space in the header flex row; the absolutely-positioned Rnd
    // overlays it and grows the wrapper as the user drags the edge.
    <div className="relative shrink-0" style={{ width: size.width, height: size.height }}>
      <Rnd
        size={size}
        position={{ x: 0, y: 0 }}
        disableDragging
        bounds="window"
        minWidth={DEFAULT_W}
        minHeight={DEFAULT_H}
        maxWidth={440}
        maxHeight={380}
        enableResizing={{ right: true, bottom: true, bottomRight: true }}
        onResize={(_e, _dir, ref) => syncSize(ref)}
        onResizeStop={(_e, _dir, ref) => syncSize(ref)}
        className="overflow-hidden rounded-xl border border-line shadow-button"
        resizeHandleComponent={{
          bottomRight: (
            <div className="flex h-4 w-4 items-center justify-center rounded-tl-md border-l border-t border-line bg-paper/95 text-faint">
              <svg width="7" height="7" viewBox="0 0 7 7" aria-hidden>
                <path d="M7 0v7H0" fill="none" stroke="currentColor" strokeWidth="1" />
                <path d="M7 3.5L3.5 7M7 6L6 7" fill="none" stroke="currentColor" strokeWidth="1" />
              </svg>
            </div>
          ),
        }}
      >
        <div className="relative h-full w-full">
          <Map
            ref={mapRef}
            mapboxAccessToken={TOKEN}
            initialViewState={{ longitude: lng, latitude: lat, zoom: 14 }}
            mapStyle="mapbox://styles/mapbox/streets-v12"
            style={{ width: "100%", height: "100%" }}
            scrollZoom={false}
            dragRotate={false}
            attributionControl={false}
          >
            <Marker longitude={lng} latitude={lat} anchor="bottom" color="#0D0D0D" />
            <NavigationControl position="top-right" showCompass={false} />
          </Map>

          {/* Open-in-Maps — street address, not coords (WEB-215). */}
          <div className="pointer-events-none absolute bottom-1 left-1 flex gap-1">
            <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" title={`Open ${address || "location"} in Google Maps`} className={`pointer-events-auto ${MAPS_BTN}`}>
              Google
            </a>
            <a href={appleMapsUrl} target="_blank" rel="noopener noreferrer" title={`Open ${address || "location"} in Apple Maps`} className={`pointer-events-auto ${MAPS_BTN}`}>
              Apple
            </a>
          </div>
        </div>
      </Rnd>
    </div>
  );
}
