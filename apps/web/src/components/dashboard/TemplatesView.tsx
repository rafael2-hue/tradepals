"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, X, Loader2, Toolbox } from "@/lib/icons";
import { LabelChip } from "./StatusBadge";
import {
  createTemplate,
  updateTemplate,
  deleteTemplate,
  createJobFromTemplate,
  type TemplateInput,
} from "@/app/dashboard/templates/actions";
import type { JobTemplate } from "@/lib/templates";
import AmountInput from "./AmountInput";

function fmtDuration(m: number): string {
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
}

const FIELD =
  "w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";

export default function TemplatesView({ templates }: { templates: JobTemplate[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<JobTemplate | "new" | null>(null);
  const [pending, start] = useTransition();

  function newJob(id: string) {
    start(async () => {
      const r = await createJobFromTemplate(id);
      if (r.jobId) router.push(`/dashboard/jobs/${r.jobId}`);
    });
  }
  function remove(id: string) {
    start(async () => {
      await deleteTemplate(id);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">Reusable defaults for common job types — title, duration, labels and standard notes.</p>
        <button
          onClick={() => setEditing("new")}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[13px] font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" /> New template
        </button>
      </div>

      {templates.length === 0 ? (
        <div className="rounded-2xl border border-line bg-canvas/50 px-5 py-14 text-center">
          <Toolbox className="mx-auto h-6 w-6 text-faint" />
          <p className="mt-2 text-[13px] text-muted">
            No templates yet. Create one to speed up repetitive jobs (EICR, consumer-unit change…).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <div key={t.id} className="flex flex-col rounded-2xl border border-line bg-paper p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[14px] font-medium text-ink">{t.name}</p>
                <span className="flex shrink-0 gap-0.5">
                  <button onClick={() => setEditing(t)} aria-label="Edit" className="rounded-full p-1 text-faint transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => remove(t.id)}
                    disabled={pending}
                    aria-label="Delete"
                    className="rounded-full p-1 text-faint transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-40 active:bg-ink/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
              {t.jobSummary ? <p className="mt-1 line-clamp-2 text-[13px] text-muted">{t.jobSummary}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-faint">
                <span>{fmtDuration(t.estimatedDuration)}</span>
                {t.labels.map((l) => (
                  <LabelChip key={l} name={l} size="sm" />
                ))}
              </div>
              <button
                onClick={() => newJob(t.id)}
                disabled={pending}
                className="mt-3 rounded-lg px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50"
              >
                New job from this
              </button>
            </div>
          ))}
        </div>
      )}

      {editing ? <TemplateModal template={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function TemplateModal({ template, onClose }: { template: JobTemplate | null; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(template?.name ?? "");
  const [summary, setSummary] = useState(template?.jobSummary ?? "");
  const [duration, setDuration] = useState(template?.estimatedDuration ?? 60);
  const [labels, setLabels] = useState<string[]>(template?.labels ?? []);
  const [labelDraft, setLabelDraft] = useState("");
  const [notes, setNotes] = useState(template?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function addLabel() {
    const v = labelDraft.trim();
    if (v && !labels.includes(v)) setLabels([...labels, v]);
    setLabelDraft("");
  }
  function save() {
    if (!name.trim()) {
      setError("Give the template a name.");
      return;
    }
    setError(null);
    const input: TemplateInput = { name, jobSummary: summary, estimatedDuration: duration, labels, notes };
    start(async () => {
      const r = template ? await updateTemplate(template.id, input) : await createTemplate(input);
      if (r.error) {
        setError(r.error);
        return;
      }
      onClose();
      router.refresh();
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative z-[81] flex max-h-[88vh] w-full max-w-[480px] flex-col rounded-2xl border border-line bg-canvas shadow-lift">
        <div className="flex shrink-0 items-center justify-between border-b border-line bg-paper px-5 py-3">
          <p className="text-[14px] font-medium text-ink">{template ? "Edit template" : "New template"}</p>
          <button onClick={onClose} aria-label="Close" className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-faint">Template name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. EICR" className={`${FIELD} h-[40px]`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-faint">Job title</span>
            <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. Electrical installation condition report" className={`${FIELD} h-[40px]`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-faint">Default duration (minutes)</span>
            <AmountInput
              decimals={0}
              min={15}
              value={duration}
              onChange={(n) => setDuration(n)}
              className={`${FIELD} h-[40px]`}
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-faint">Default labels</span>
            <div className="flex items-center gap-1.5">
              <input
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLabel();
                  }
                }}
                placeholder="Add a label…"
                className={`${FIELD} h-[36px] flex-1`}
              />
              <button onClick={addLabel} className="shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5">
                Add
              </button>
            </div>
            {labels.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {labels.map((l) => (
                  <button
                    key={l}
                    onClick={() => setLabels(labels.filter((x) => x !== l))}
                    className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 hover:bg-canvas"
                  >
                    <LabelChip name={l} size="sm" />
                    <X className="h-3 w-3 text-faint" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-faint">Standard notes / checklist</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Steps, kit, reminders…" className={`${FIELD} resize-y py-2.5`} />
          </label>
          {error ? <p className="px-1 text-[12px] text-red-600">{error}</p> : null}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line bg-paper px-5 py-3">
          <button onClick={onClose} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:text-ink">Cancel</button>
          <button
            onClick={save}
            disabled={pending || !name.trim()}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {template ? "Save" : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}
