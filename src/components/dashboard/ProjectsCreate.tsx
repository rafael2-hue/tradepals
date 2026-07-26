"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyProject } from "@/app/dashboard/projects/actions";
import Button from "./Button";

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
    <Button variant="primary" onClick={create} disabled={pending} title="Create a new project" aria-label="Create a new project">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
      {/* WEB-471 — label collapses to the icon on mobile so the header cluster never overflows. */}
      <span className="hidden sm:inline">Create A New Project</span>
    </Button>
  );
}
