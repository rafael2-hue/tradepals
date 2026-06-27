"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyJob } from "@/app/dashboard/jobs/actions";

/**
 * "+ Create A New Job" header button (WEB-218). Creates an empty, editable job
 * (NOT a quote — the old grey "+" wrongly opened New Quote) and opens its detail
 * page. Brand-blue labelled square — an explicit founder exception to the
 * blue-is-money rule, mirrored by ProjectsCreate.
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
    <button
      type="button"
      onClick={create}
      disabled={pending}
      title="Create a new job"
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-[13px] font-medium text-white shadow-button transition-colors hover:bg-brand-600 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" strokeWidth={2} />}
      Create A New Job
    </button>
  );
}
