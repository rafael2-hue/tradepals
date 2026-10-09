"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Loader2, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { addProjectMember, removeProjectMember } from "@/app/dashboard/projects/actions";
import type { ProjectMember } from "@/lib/projects-types";

type Staff = { id: string; name: string; isSelf: boolean };

const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const ROLES = ["lead", "member", "contractor", "client_guest"];
const ROLE_LABEL: Record<string, string> = {
  lead: "Lead",
  member: "Member",
  contractor: "Contractor",
  client_guest: "Client (guest)",
};

export default function ProjectMembers({
  projectId,
  members,
  staff,
}: {
  projectId: string;
  members: ProjectMember[];
  staff: Staff[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<"staff" | "external">("staff");
  const [staffId, setStaffId] = useState<string>("");
  const [ext, setExt] = useState({ name: "", company: "", trade: "", email: "" });
  const [role, setRole] = useState("member");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const staffName = staff.find((s) => s.id === staffId)?.name;

  function reset() {
    setAdding(false);
    setStaffId("");
    setExt({ name: "", company: "", trade: "", email: "" });
    setRole("member");
    setError(null);
    setTab("staff");
  }

  function add() {
    setError(null);
    start(async () => {
      const res = await addProjectMember(projectId, {
        electricianId: tab === "staff" ? staffId || null : null,
        externalName: tab === "external" ? ext.name : undefined,
        externalCompany: tab === "external" ? ext.company : undefined,
        externalTrade: tab === "external" ? ext.trade : undefined,
        externalEmail: tab === "external" ? ext.email : undefined,
        role,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      reset();
      router.refresh();
    });
  }

  function remove(id: string) {
    start(async () => {
      await removeProjectMember(projectId, id);
      router.refresh();
    });
  }

  return (
    <div>
      <ul className="space-y-2">
        {members.length === 0 ? (
          <li className="text-[13px] text-faint">No members yet.</li>
        ) : (
          members.map((m) => (
            <li key={m.id} className="group flex items-center gap-2.5">
              <Avatar name={m.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] text-ink">{m.name}</div>
                <div className="truncate text-[12px] text-faint">
                  {ROLE_LABEL[m.role] ?? m.role}
                  {m.isExternal && (m.company || m.trade) ? ` · ${[m.company, m.trade].filter(Boolean).join(" · ")}` : ""}
                  {m.isExternal ? "" : " · staff"}
                </div>
              </div>
              <button
                onClick={() => remove(m.id)}
                disabled={pending}
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 active:bg-ink/10"
                aria-label={`Remove ${m.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))
        )}
      </ul>

      {adding ? (
        <div className="mt-3 rounded-xl border border-line bg-canvas p-3">
          <div className="mb-2.5 flex gap-1 rounded-lg bg-paper p-0.5">
            {(["staff", "external"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                  tab === t ? "bg-canvas text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {t === "staff" ? "Staff" : "External"}
              </button>
            ))}
          </div>

          {tab === "staff" ? (
            <Menu>
              <MenuButton className={`${FIELD} flex items-center justify-between text-left`}>
                <span className={staffName ? "text-ink" : "text-faint"}>{staffName || "Pick a staff member"}</span>
                <ChevronDown className="h-4 w-4 text-faint" />
              </MenuButton>
              <MenuItems align="start" width={240} className="max-h-52 overflow-y-auto">
                {staff.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStaffId(s.id)}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                  >
                    <Avatar name={s.name} size="xs" />
                    {s.isSelf ? `${s.name} (you)` : s.name}
                  </button>
                ))}
              </MenuItems>
            </Menu>
          ) : (
            <div className="space-y-2">
              <input className={FIELD} placeholder="Name" value={ext.name} onChange={(e) => setExt({ ...ext, name: e.target.value })} />
              <div className="flex gap-2">
                <input className={FIELD} placeholder="Company" value={ext.company} onChange={(e) => setExt({ ...ext, company: e.target.value })} />
                <input className={FIELD} placeholder="Trade" value={ext.trade} onChange={(e) => setExt({ ...ext, trade: e.target.value })} />
              </div>
              <input className={FIELD} placeholder="Email" value={ext.email} onChange={(e) => setExt({ ...ext, email: e.target.value })} />
            </div>
          )}

          <div className="mt-2 flex items-center gap-2">
            <Menu>
              <MenuButton className={`${FIELD} flex w-auto items-center gap-1.5 px-2.5 text-left`}>
                <span className="text-ink">{ROLE_LABEL[role]}</span>
                <ChevronDown className="h-4 w-4 text-faint" />
              </MenuButton>
              <MenuItems align="start" width={170}>
                {ROLES.map((r) => (
                  <button key={r} onClick={() => setRole(r)} className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink">
                    {ROLE_LABEL[r]}
                  </button>
                ))}
              </MenuItems>
            </Menu>
            <button
              onClick={add}
              disabled={pending}
              className="flex h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Add
            </button>
            <button onClick={reset} className="rounded-full px-2 py-1 text-[13px] text-muted hover:text-ink">
              Cancel
            </button>
          </div>
          {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add member
        </button>
      )}
    </div>
  );
}
