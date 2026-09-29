"use client";

import { useEffect, useRef } from "react";
import { updateJobFields } from "@/app/dashboard/jobs/actions";

/**
 * Self-heal for jobs whose address was saved without coordinates (WEB-215).
 * The server geocodes the address at render time to show the map immediately;
 * this persists those coords to customer_lat/customer_lng once, so the column
 * is set for next time (and for the WEB-219 header thumbnail). Renders nothing.
 */
export default function BackfillJobGeo({ jobId, lat, lng }: { jobId: string; lat: number; lng: number }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void updateJobFields(jobId, { customerLat: lat, customerLng: lng }).catch(() => {});
  }, [jobId, lat, lng]);
  return null;
}
