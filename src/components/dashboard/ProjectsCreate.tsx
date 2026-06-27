"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { createProject } from "@/app/dashboard/projects/actions";

const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

/** New-project create button (header cluster, #9) + modal (#4). */
export default function ProjectsCreate({ contacts }: { contacts: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    name: "",
    clientCompany: "",
    contactId: "" as string,
    siteAddress: "",
    description: "",
    startsOn: "",
    dueOn: "",
  });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const customerName = contacts.find((c) => c.id === f.contactId)?.name;

  function create() {
    if (!f.name.trim()) {
      setError("Give the project a name.");
      return;
    }
    setError(null);
    start(async () => {
      const res = await createProject({
        name: f.name,
        clientCompany: f.clientCompany,
        contactId: f.contactId || null,
        siteAddress: f.siteAddress,
        description: f.description,
        startsOn: f.startsOn,
        dueOn: f.dueOn,
      });
      if (res.error || !res.id) {
        setError(res.error || "Couldn't create the project.");
        return;
      }
      router.push(`/dashboard/projects/${res.id}`);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Create a new project"
        aria-label="Create a new project"
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-[13px] font-medium text-white shadow-button transition-colors hover:bg-brand-600"
      >
        <Plus className="h-4 w-4" strokeWidth={2} />
        Create A New Project
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 py-10"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-line bg-paper p-5 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[14px] font-medium text-ink">New project</h2>
            <p className="mt-0.5 text-[13px] text-faint">A container for multi-party work — staff, contractors, jobs and documents.</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className={LABEL}>Project name</span>
                <input className={FIELD} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Co-op Mansfield refit" autoFocus />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Client / main contractor</span>
                <input className={FIELD} value={f.clientCompany} onChange={(e) => setF({ ...f, clientCompany: e.target.value })} placeholder="e.g. Co-op" />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Customer</span>
                {contacts.length > 0 ? (
                  <Menu>
                    <MenuButton className={`${FIELD} flex items-center justify-between text-left`}>
                      <span className={customerName ? "text-ink" : "text-faint"}>{customerName || "Pick a customer"}</span>
                      <ChevronDown className="h-4 w-4 text-faint" />
                    </MenuButton>
                    <MenuItems align="start" width={260} className="max-h-56 overflow-y-auto">
                      <button onClick={() => setF({ ...f, contactId: "" })} className="flex w-full px-4 py-2 text-left text-[13px] text-faint hover:bg-canvas">
                        None
                      </button>
                      {contacts.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setF({ ...f, contactId: c.id })}
                          className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                        >
                          {c.name}
                        </button>
                      ))}
                    </MenuItems>
                  </Menu>
                ) : (
                  <input className={FIELD} disabled placeholder="No customers yet" />
                )}
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className={LABEL}>Site address</span>
                <input className={FIELD} value={f.siteAddress} onChange={(e) => setF({ ...f, siteAddress: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Start date</span>
                <input type="date" className={FIELD} value={f.startsOn} onChange={(e) => setF({ ...f, startsOn: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={LABEL}>Due date</span>
                <input type="date" className={FIELD} value={f.dueOn} onChange={(e) => setF({ ...f, dueOn: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className={LABEL}>Description</span>
                <textarea className={`${FIELD} h-auto py-2`} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
              </label>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              {error ? <span className="mr-auto text-[13px] text-red-600">{error}</span> : null}
              <button onClick={() => setOpen(false)} className="rounded-full px-4 py-2 text-[13px] text-muted hover:text-ink">
                Cancel
              </button>
              <button
                onClick={create}
                disabled={pending || !f.name.trim()}
                className="flex h-[40px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create project
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
