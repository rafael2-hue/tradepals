"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, X, ChevronDown, Toolbox } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { linkJobToProject, unlinkJobFromProject } from "@/app/dashboard/projects/actions";
import type { ProjectJobLite } from "@/lib/projects";

export default function ProjectLinkedJobs({
  projectId,
  jobs,
  linkable,
}: {
  projectId: string;
  jobs: ProjectJobLite[];
  linkable: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          Jobs
          {jobs.length ? <span className="text-[13px] font-normal text-faint">{jobs.length}</span> : null}
        </h2>
        {linkable.length > 0 ? (
          <Menu>
            <MenuButton className="flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink">
              <Plus className="h-3.5 w-3.5" /> Link a job <ChevronDown className="h-3.5 w-3.5" />
            </MenuButton>
            <MenuItems align="end" width={260} className="max-h-64 overflow-y-auto">
              {linkable.map((j) => (
                <button
                  key={j.id}
                  onClick={() => run(() => linkJobToProject(projectId, j.id))}
                  className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  {j.name}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : null}
      </div>

      <div className="mt-3 space-y-2">
        {jobs.length === 0 ? (
          <p className="text-[13px] text-faint">No jobs linked yet. Link existing jobs to group them under this project.</p>
        ) : (
          jobs.map((j) => (
            <div key={j.id} className="group flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
              <Toolbox className="h-4 w-4 shrink-0 text-faint" />
              <Link href={`/dashboard/jobs/${j.id}`} className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-ink hover:underline">{j.name}</div>
                <div className="text-[12px] capitalize text-faint">{j.status}</div>
              </Link>
              <button
                onClick={() => run(() => unlinkJobFromProject(projectId, j.id))}
                disabled={pending}
                className="shrink-0 rounded-md p-1 text-faint opacity-0 transition hover:bg-canvas hover:text-red-600 group-hover:opacity-100"
                aria-label={`Unlink ${j.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
