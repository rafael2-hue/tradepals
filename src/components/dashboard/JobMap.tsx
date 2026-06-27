"use client";

import dynamic from "next/dynamic";
import type { JobMapProps } from "./JobMapInner";

// mapbox-gl touches window/document on import, so the map must be client-only.
const JobMapInner = dynamic(() => import("./JobMapInner"), {
  ssr: false,
  loading: () => <div className="h-[108px] w-[144px] shrink-0 animate-pulse rounded-xl border border-line bg-canvas" />,
});

export default function JobMap(props: JobMapProps) {
  return <JobMapInner {...props} />;
}
