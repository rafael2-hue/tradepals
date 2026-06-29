"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, X, Briefcase, Trash2, ChevronDown, Users } from "@/lib/icons";
import {
  STAFF_CAPABILITIES,
  ROLE_META,
  type StaffMember,
  type StaffInvite,
  type StaffCapability,
  type StaffPresence,
} from "@/lib/team-types";
import {
  inviteStaff,
  cancelStaffInvite,
  setStaffPermission,
  setStaffRole,
  removeStaff,
  resendStaffInvite,
  applyRolePreset,
} from "@/app/dashboard/team/actions";

function initialsOf(name: string, email: string): string {
  const base = name?.trim() || email;
  const parts = base.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Small status pill (WEB-239) — Active member, Invited / Expired invite. */
function StatusPill({ tone, children }: { tone: "active" | "invited" | "expired"; children: React.ReactNode }) {
  const cls =
    tone === "active" ? "bg-green-50 text-green-700" : tone === "expired" ? "bg-canvas text-faint" : "bg-canvas text-muted";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tone === "active" ? "bg-green-500" : tone === "expired" ? "bg-faint" : "bg-amber-500"}`} />
      {children}
    </span>
  );
}

function Switch({ on, busy, onToggle }: { on: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={busy}
      onClick={onToggle}
      className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-brand-500" : "bg-line"}`}
    >
      <span className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white transition-transform ${on ? "translate-x-[20px]" : "translate-x-[2px]"}`} />
    </button>
  );
}

/** One roster row + (for employees) an expandable access panel. */
function MemberRow({ member, active, presence }: { member: StaffMember; active: number; presence: StaffPresence | null }) {
  const router = useRouter();
  const role = ROLE_META[member.account_role];
  const isEmployee = member.account_role === "employee";
  const canRemove = !member.is_self && member.account_role !== "owner";
  const [open, setOpen] = useState(false);
  const [perms, setPerms] = useState<Record<string, boolean>>(member.permissions ?? {});
  const [busyKey, setBusyKey] = useState<StaffCapability | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function changeRole(next: "admin" | "employee") {
    if (next === member.account_role) return;
    setErr(null);
    setRoleBusy(true);
    startTransition(async () => {
      const { error } = await setStaffRole(member.id, next);
      // New employee with no access yet → seed sensible defaults (WEB-241).
      const hadNoAccess = Object.values(member.permissions ?? {}).every((v) => !v);
      if (!error && next === "employee" && hadNoAccess) await applyRolePreset(member.id, "employee");
      setRoleBusy(false);
      if (error) setErr("Couldn't change the role. Try again.");
      else router.refresh();
    });
  }

  function toggle(key: StaffCapability) {
    const next = !perms[key];
    setErr(null);
    setBusyKey(key);
    setPerms((p) => ({ ...p, [key]: next }));
    startTransition(async () => {
      const { error } = await setStaffPermission(member.id, key, next);
      setBusyKey(null);
      if (error) {
        setPerms((p) => ({ ...p, [key]: !next }));
        setErr("Couldn't update that permission. Try again.");
        return;
      }
      router.refresh();
    });
  }

  function remove() {
    if (!window.confirm(`Remove ${member.contact_name || member.email} from the team? They'll lose access to this account.`)) return;
    setErr(null);
    setRemoving(true);
    startTransition(async () => {
      const { error } = await removeStaff(member.id);
      setRemoving(false);
      if (error) setErr("Couldn't remove this member. Try again.");
      else router.refresh();
    });
  }

  return (
    <>
      <tr className="group border-t border-line transition-colors hover:bg-canvas first:border-t-0">
        <td className="px-5 py-3">
          <div className="flex items-center gap-3">
            {isEmployee ? (
              <button
                onClick={() => setOpen((o) => !o)}
                title="Access"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-faint transition-colors hover:text-ink"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
              </button>
            ) : (
              <span className="h-5 w-5 shrink-0" />
            )}
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-canvas text-[12px] font-medium text-ink">
              {initialsOf(member.contact_name, member.email)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">
                {member.contact_name || member.email}
                {member.is_self ? <span className="ml-1.5 text-[12px] font-normal text-faint">you</span> : null}
              </p>
              <p className="truncate text-[12px] text-muted">{member.email}</p>
            </div>
          </div>
        </td>
        <td className="px-5 py-3">
          {member.account_role === "owner" || member.is_self ? (
            <span className="text-[12px] font-medium text-muted">{role.label}</span>
          ) : (
            <select
              value={member.account_role}
              disabled={roleBusy}
              onChange={(e) => changeRole(e.target.value as "admin" | "employee")}
              className="rounded-full border border-line bg-paper px-2.5 py-1 text-[12px] font-medium text-ink outline-none focus:border-brand-400 disabled:opacity-50"
              aria-label="Change role"
            >
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
            </select>
          )}
        </td>
        <td className="px-5 py-3">
          <StatusPill tone="active">Active</StatusPill>
        </td>
        <td className="hidden px-5 py-3 sm:table-cell">
          <Link
            href={`/dashboard/jobs?assignee=${member.id}`}
            className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-ink"
          >
            <Briefcase className="h-3.5 w-3.5" />
            {active} {active === 1 ? "job" : "jobs"}
          </Link>
        </td>
        <td className="hidden px-5 py-3 md:table-cell">
          <span className="flex items-center gap-2 text-[13px]">
            <span className={`h-2 w-2 shrink-0 rounded-full ${presence?.currentJob ? "bg-amber-500" : "bg-green-500"}`} aria-hidden />
            {presence?.currentJob ? (
              <Link href={`/dashboard/jobs/${presence.currentJob.id}`} className="min-w-0 truncate text-ink hover:underline">
                On a job · {presence.currentJob.customer}
              </Link>
            ) : (
              <span className="text-muted">Available</span>
            )}
          </span>
        </td>
        <td className="px-2 py-3 text-right">
          {canRemove ? (
            <button
              onClick={remove}
              disabled={removing}
              title="Remove from team"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition-colors hover:bg-paper hover:text-red-600 group-hover:opacity-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </td>
      </tr>
      {isEmployee && open ? (
        <tr className="bg-canvas">
          <td colSpan={6} className="px-5 pb-4 pt-1">
            <div className="rounded-xl border border-line bg-paper p-4">
              <p className="text-[12px] font-medium text-faint">Access</p>
              <div className="mt-2.5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {STAFF_CAPABILITIES.map((cap) => (
                  <div key={cap.key} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] text-ink">{cap.label}</p>
                      <p className="text-[12px] text-faint">{cap.description}</p>
                    </div>
                    <Switch on={!!perms[cap.key]} busy={busyKey === cap.key} onToggle={() => toggle(cap.key)} />
                  </div>
                ))}
              </div>
              {err ? <p className="mt-3 text-[13px] text-red-600">{err}</p> : null}
            </div>
          </td>
        </tr>
      ) : err ? (
        <tr>
          <td colSpan={6} className="px-5 pb-2 text-[13px] text-red-600">
            {err}
          </td>
        </tr>
      ) : null}
    </>
  );
}

/** One employee row in the permissions matrix (WEB-241). */
function MatrixRow({ member }: { member: StaffMember }) {
  const router = useRouter();
  const [perms, setPerms] = useState<Record<string, boolean>>(member.permissions ?? {});
  const [busyKey, setBusyKey] = useState<StaffCapability | null>(null);
  const [applying, setApplying] = useState(false);
  const [, start] = useTransition();

  function toggle(key: StaffCapability) {
    const next = !perms[key];
    setBusyKey(key);
    setPerms((p) => ({ ...p, [key]: next }));
    start(async () => {
      const { error } = await setStaffPermission(member.id, key, next);
      setBusyKey(null);
      if (error) {
        setPerms((p) => ({ ...p, [key]: !next }));
        return;
      }
      router.refresh();
    });
  }

  function applyDefaults() {
    setApplying(true);
    start(async () => {
      await applyRolePreset(member.id, "employee");
      setApplying(false);
      router.refresh();
    });
  }

  return (
    <tr className="border-t border-line transition-colors hover:bg-canvas">
      <td className="px-5 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-canvas text-[11px] font-medium text-ink">
            {initialsOf(member.contact_name, member.email)}
          </div>
          <p className="truncate text-[13px] font-medium text-ink">{member.contact_name || member.email}</p>
        </div>
      </td>
      {STAFF_CAPABILITIES.map((cap) => (
        <td key={cap.key} className="px-3 py-3 text-center">
          <input
            type="checkbox"
            checked={!!perms[cap.key]}
            disabled={busyKey === cap.key}
            onChange={() => toggle(cap.key)}
            aria-label={`${cap.label} for ${member.contact_name || member.email}`}
            className="h-4 w-4 cursor-pointer accent-ink disabled:opacity-50"
          />
        </td>
      ))}
      <td className="px-3 py-3 text-right">
        <button
          onClick={applyDefaults}
          disabled={applying}
          title="Reset to employee defaults"
          className="whitespace-nowrap text-[12px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-50"
        >
          {applying ? "…" : "Defaults"}
        </button>
      </td>
    </tr>
  );
}

export default function TeamManager({
  staff,
  invites,
  activeCounts,
  presence,
}: {
  staff: StaffMember[];
  invites: StaffInvite[];
  activeCounts: Record<string, number>;
  presence: Record<string, StaffPresence>;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"employee" | "admin">("employee");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [invitePending, startInvite] = useTransition();
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [, startCancel] = useTransition();
  const [resendId, setResendId] = useState<string | null>(null);
  const [, startResend] = useTransition();

  const isExpired = (inv: StaffInvite) => new Date(inv.expires_at).getTime() < Date.now();

  function submitInvite(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startInvite(async () => {
      const { error } = await inviteStaff(email, role);
      if (error) {
        setMsg({ kind: "err", text: error });
        return;
      }
      setMsg({ kind: "ok", text: `Invite sent to ${email.trim().toLowerCase()}.` });
      setEmail("");
      router.refresh();
    });
  }

  function cancel(id: string) {
    setCancelId(id);
    startCancel(async () => {
      await cancelStaffInvite(id);
      setCancelId(null);
      router.refresh();
    });
  }

  function resend(inv: StaffInvite) {
    setResendId(inv.id);
    setMsg(null);
    startResend(async () => {
      const { error } = await resendStaffInvite(inv.email, inv.role);
      setResendId(null);
      setMsg(error ? { kind: "err", text: error } : { kind: "ok", text: `Invite re-sent to ${inv.email}.` });
      router.refresh();
    });
  }

  const others = staff.filter((m) => !m.is_self).length;
  const employees = staff.filter((m) => m.account_role === "employee");

  return (
    <div className="space-y-6">
      {/* Invite */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Invite a team member</h2>
        <form onSubmit={submitInvite} className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@business.co.uk"
            className="h-[46px] w-full rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper sm:w-auto sm:min-w-[240px] sm:flex-1"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "employee" | "admin")}
            className="h-[46px] w-full rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper sm:w-auto"
          >
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            disabled={invitePending || !email.trim()}
            className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-60 sm:w-auto"
          >
            <UserPlus className="h-4 w-4" /> {invitePending ? "Sending…" : "Send invite"}
          </button>
        </form>
        {msg ? <p className={`mt-3 text-[13px] ${msg.kind === "ok" ? "text-green-600" : "text-red-600"}`}>{msg.text}</p> : null}
        <p className="mt-2 text-[12px] text-faint">
          Employees start with no access — grant capabilities per person from their row below. Admins get full access.
        </p>
      </section>

      {/* Pending invites — always visible (WEB-240) */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">
          Pending invites <span className="text-faint">· {invites.length}</span>
        </h2>
        {invites.length === 0 ? (
          <p className="mt-2 text-[13px] text-faint">No pending invites.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {invites.map((inv) => (
              <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] text-ink">{inv.email}</p>
                    {isExpired(inv) ? <StatusPill tone="expired">Expired</StatusPill> : <StatusPill tone="invited">Invited</StatusPill>}
                  </div>
                  <p className="text-[12px] text-faint">
                    {ROLE_META[inv.role].label} · {isExpired(inv) ? "expired" : "expires"} {new Date(inv.expires_at).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => resend(inv)}
                    disabled={resendId === inv.id}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    {resendId === inv.id ? "Resending…" : "Resend"}
                  </button>
                  <button
                    onClick={() => cancel(inv.id)}
                    disabled={cancelId === inv.id}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" /> {cancelId === inv.id ? "Cancelling…" : "Cancel"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Roster */}
      <section>
        <h2 className="mb-1 px-0.5 text-[13px] font-semibold text-ink">
          Team <span className="text-faint">· {staff.length}</span>
        </h2>
        <p className="mb-3 px-0.5 text-[12px] text-faint">
          Status is derived from job assignment. Live presence (travelling / off) and location arrive from the app.
        </p>
        <div className="-mx-5">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[12px] text-faint">
                <th className="px-5 py-2.5 font-medium">Member</th>
                <th className="px-5 py-2.5 font-medium">Role</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="hidden px-5 py-2.5 font-medium sm:table-cell">Active jobs</th>
                <th className="hidden px-5 py-2.5 font-medium md:table-cell">Presence</th>
                <th className="w-8 px-2" />
              </tr>
            </thead>
            <tbody>
              {staff.map((m) => (
                <MemberRow key={m.id} member={m} active={activeCounts[m.id] ?? 0} presence={presence[m.id] ?? null} />
              ))}
            </tbody>
          </table>
        </div>
        {others === 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-line px-6 py-10 text-center">
            <Users className="h-7 w-7 text-faint" />
            <p className="mt-3 text-[14px] font-medium text-ink">No team members yet</p>
            <p className="mt-1 max-w-sm text-[13px] text-faint">
              It&apos;s just you so far. Invite your first team member using the form above — employees can be given access per capability.
            </p>
          </div>
        ) : null}
      </section>

      {/* Permissions matrix (WEB-241) — who can do what, in one view */}
      <section>
        <h2 className="mb-1 px-0.5 text-[13px] font-semibold text-ink">Permissions</h2>
        <p className="mb-3 px-0.5 text-[12px] text-faint">
          Who can do what. The owner and admins have full access — set each employee&apos;s capabilities here.
        </p>
        {employees.length === 0 ? (
          <p className="rounded-2xl border border-line px-5 py-8 text-center text-[13px] text-faint">
            No employees yet — invite one to grant capabilities.
          </p>
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[11px] text-faint">
                  <th className="whitespace-nowrap px-5 py-2.5 font-medium">Employee</th>
                  {STAFF_CAPABILITIES.map((cap) => (
                    <th key={cap.key} title={cap.description} className="whitespace-nowrap px-3 py-2.5 text-center font-medium">
                      {cap.label}
                    </th>
                  ))}
                  <th className="px-3" />
                </tr>
              </thead>
              <tbody>
                {employees.map((m) => (
                  <MatrixRow key={m.id} member={m} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
