"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyJob } from "@/app/dashboard/jobs/actions";
import Button from "./Button";

/**
 * "+ Create A New Job" header button (WEB-218). Creates an empty, editable job
 * (NOT a quote — the old grey "+" wrongly opened New Quote) and opens its detail
 * page. Onyx primary (keeps blue for money only), mirrored by ProjectsCreate.
 */
export default function JobsCreate() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function create() {
    start(async () => {
      const r = await createEmptyJob();
      if (r.jobId) router.push(`/dashboard/jobs/${r.jobId}`);
    });
  }

  return (
    <Button variant="primary" onClick={create} disabled={pending} title="Create a new job" aria-label="Create a new job">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
      {/* WEB-471 — label collapses to the icon on mobile so the header cluster never overflows. */}
      <span className="hidden sm:inline">Create A New Job</span>
    </Button>
  );
}
