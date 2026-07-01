"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyProject } from "@/app/dashboard/projects/actions";

/**
 * "Create A New Project" header button (WEB-250). Creates an empty, editable
 * project and lands on its detail page — the Jobs pattern (no modal). Onyx
 * primary, mirrors JobsCreate.
 */
export default function ProjectsCreate() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function create() {
    start(async () => {
      const r = await createEmptyProject();
      if (r.id) router.push(`/dashboard/projects/${r.id}`);
    });
  }

  return (
    <button
      type="button"
      onClick={create}
      disabled={pending}
      title="Create a new project"
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-medium text-paper shadow-button transition-colors hover:bg-ink-700 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" strokeWidth={2} />}
      Create A New Project
    </button>
  );
}
