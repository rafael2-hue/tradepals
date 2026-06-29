"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, X, Briefcase, Trash2 } from "@/lib/icons";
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
} from "@/app/dashboard/team/actions";

/** Small status pill (WEB-239) — Active member, Invited / Expired invite. */
function StatusPill({ tone, children }: { tone: "active" | "invited" | "expired"; children: React.ReactNode }) {
  const cls =
    tone === "active"
      ? "bg-green-50 text-green-700"
      : tone === "expired"
        ? "bg-canvas text-faint"
        : "bg-canvas text-muted";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${tone === "active" ? "bg-green-500" : tone === "expired" ? "bg-faint" : "bg-amber-500"}`}
      />
      {children}
    </span>
  );
}

function initialsOf(name: string, email: string): string {
  const base = name?.trim() || email;
  const parts = base.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Switch({
  on,
  busy,
  onToggle,
}: {
  on: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={busy}
      onClick={onToggle}
      className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${
        on ? "bg-brand-500" : "bg-line"
      }`}
    >
      <span
        className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white transition-transform ${
          on ? "translate-x-[20px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

function MemberCard({ member, active, presence }: { member: StaffMember; active: number; presence: StaffPresence | null }) {
  const router = useRouter();
  const role = ROLE_META[member.account_role];
  const isEmployee = member.account_role === "employee";
  const [perms, setPerms] = useState<Record<string, boolean>>(member.permissions ?? {});
  const [busyKey, setBusyKey] = useState<StaffCapability | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [, startTransition] = useTransition();

  const canRemove = !member.is_self && member.account_role !== "owner";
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

  function changeRole(next: "admin" | "employee") {
    if (next === member.account_role) return;
    setErr(null);
    setRoleBusy(true);
    startTransition(async () => {
      const { error } = await setStaffRole(member.id, next);
      setRoleBusy(false);
      if (error) setErr("Couldn't change the role. Try again.");
      else router.refresh();
    });
  }

  function toggle(key: StaffCapability) {
    const next = !perms[key];
    setErr(null);
    setBusyKey(key);
    setPerms((p) => ({ ...p, [key]: next })); // optimistic
    startTransition(async () => {
      const { error } = await setStaffPermission(member.id, key, next);
      setBusyKey(null);
      if (error) {
        setPerms((p) => ({ ...p, [key]: !next })); // revert
        setErr("Couldn't update that permission. Try again.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-[18px] border border-line bg-paper p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-[13px] font-medium text-ink">
          {initialsOf(member.contact_name, member.email)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-ink">{member.contact_name || member.email}</p>
            {member.is_self ? <span className="text-[12px] text-faint">you</span> : null}
            <StatusPill tone="active">Active</StatusPill>
          </div>
          <p className="truncate text-[13px] text-muted">{member.email}</p>
        </div>
        {member.account_role === "owner" || member.is_self ? (
          <span className="shrink-0 text-[12px] font-medium text-muted">{role.label}</span>
        ) : (
          <select
            value={member.account_role}
            disabled={roleBusy}
            onChange={(e) => changeRole(e.target.value as "admin" | "employee")}
            className="shrink-0 rounded-full border border-line bg-paper px-2.5 py-1 text-[12px] font-medium text-ink outline-none focus:border-brand-400 disabled:opacity-50"
            aria-label="Change role"
          >
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
        )}
        {canRemove ? (
          <button
            onClick={remove}
            disabled={removing}
            title="Remove from team"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-red-600 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {/* Oversight presence (WEB-130) — derived from job assignment. */}
      <div className="mt-3 flex items-center gap-2 text-[13px]">
        <span className={`h-2 w-2 shrink-0 rounded-full ${presence?.currentJob ? "bg-amber-500" : "bg-green-500"}`} aria-hidden />
        {presence?.currentJob ? (
          <span className="min-w-0 truncate text-ink">
            On a job ·{" "}
            <Link href={`/dashboard/jobs/${presence.currentJob.id}`} className="font-medium text-ink hover:underline">
              {presence.currentJob.customer}
            </Link>
          </span>
        ) : (
          <span className="text-muted">Available</span>
        )}
      </div>

      <Link
        href={`/dashboard/jobs?assignee=${member.id}`}
        className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
      >
        <Briefcase className="h-3.5 w-3.5" />
        {active} active {active === 1 ? "job" : "jobs"} · View
      </Link>

      {isEmployee ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-[12px] text-faint">Access</p>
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
      ) : (
        <p className="mt-3 border-t border-line pt-3 text-[13px] text-muted">Full access to the account.</p>
      )}
    </div>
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

  return (
    <div className="space-y-6">
      {/* Invite */}
      <section className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Invite a team member</h2>
        <form onSubmit={submitInvite} className="mt-3 flex flex-wrap items-center gap-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@business.co.uk"
            className="h-[46px] min-w-[240px] flex-1 rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "employee" | "admin")}
            className="h-[46px] rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          >
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            disabled={invitePending || !email.trim()}
            className="inline-flex h-[46px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" /> {invitePending ? "Sending…" : "Send invite"}
          </button>
        </form>
        {msg ? (
          <p className={`mt-3 text-[13px] ${msg.kind === "ok" ? "text-green-600" : "text-red-600"}`}>{msg.text}</p>
        ) : null}
        <p className="mt-2 text-[12px] text-faint">
          Employees start with no access — grant capabilities per person below. Admins get full access.
        </p>
      </section>

      {/* Pending invites */}
      {invites.length > 0 ? (
        <section className="rounded-[18px] border border-line bg-paper p-5">
          <h2 className="text-[13px] font-semibold text-ink">Pending invites</h2>
          <ul className="mt-3 divide-y divide-line">
            {invites.map((inv) => (
              <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] text-ink">{inv.email}</p>
                    {isExpired(inv) ? (
                      <StatusPill tone="expired">Expired</StatusPill>
                    ) : (
                      <StatusPill tone="invited">Invited</StatusPill>
                    )}
                  </div>
                  <p className="text-[12px] text-faint">
                    {ROLE_META[inv.role].label} · {isExpired(inv) ? "expired" : "expires"}{" "}
                    {new Date(inv.expires_at).toLocaleDateString("en-GB")}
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
        </section>
      ) : null}

      {/* Roster */}
      <section>
        <h2 className="mb-1 text-[13px] font-semibold text-ink">
          Team <span className="text-faint">· {staff.length}</span>
        </h2>
        <p className="mb-3 text-[12px] text-faint">
          Status is derived from job assignment. Live presence (travelling / off) and location arrive from the app.
        </p>
        <div className="space-y-4">
          {staff.map((m) => (
            <MemberCard key={m.id} member={m} active={activeCounts[m.id] ?? 0} presence={presence[m.id] ?? null} />
          ))}
        </div>
      </section>
    </div>
  );
}
