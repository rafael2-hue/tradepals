"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, X, Trash2, ChevronDown, Users } from "@/lib/icons";
import {
  STAFF_CAPABILITIES,
  CAPABILITY_GROUPS,
  EMPLOYEE_BUNDLE,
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
import Avatar from "./Avatar";
import { T_WRAP } from "@/lib/table";

/** Small status pill (WEB-239) — Active member, Invited / Expired invite. */
function StatusPill({ tone, children }: { tone: "active" | "invited" | "expired"; children: React.ReactNode }) {
  const cls =
    tone === "active" ? "bg-green-50 text-green-700" : tone === "expired" ? "bg-canvas text-faint" : "bg-canvas text-muted";
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tone === "active" ? "bg-green-500" : tone === "expired" ? "bg-faint" : "bg-amber-500"}`} />
      {children}
    </span>
  );
}

/**
 * Access toggle (WEB-413). Onyx when on (blue stays money-only — design rule #2),
 * not blue. Knob fix: pinned at `left-[2px]` and travels a fixed 18px
 * (track 42 − knob 20 − 2×2 gap), so it sits flush inside the track in BOTH
 * states — the old build used an unpinned knob + a 20px shift that overshot the
 * right edge. Knob is `bg-paper` so it stays visible against the onyx track in
 * dark mode too.
 */
function Switch({ on, busy, onToggle, label }: { on: boolean; busy: boolean; onToggle: () => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={onToggle}
      className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-ink" : "bg-line"}`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-[20px] w-[20px] rounded-full bg-paper shadow-sm transition-transform ${on ? "translate-x-[18px]" : "translate-x-0"}`}
      />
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
      setRoleBusy(false);
      if (error) setErr("Couldn't change the role. Try again.");
      else router.refresh();
    });
  }

  function toggle(key: StaffCapability) {
    // Effective value honours the Employee bundle default when unset (certificates
    // are ON out of the box), so the first tap flips the *shown* state, not a stale
    // `undefined` (WEB-413).
    const current = perms[key] ?? EMPLOYEE_BUNDLE[key];
    const next = !current;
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

  // Access summary (WEB-422) — derived from the REAL WEB-413 capability model, not
  // invented roles. Owner/Admin have everything; an employee's summary is built from
  // the effective capabilities (live `perms` state, so it updates as toggles flip).
  // Uses `has()` = permissions override ?? EMPLOYEE_BUNDLE default.
  const has = (k: StaffCapability) => perms[k] ?? EMPLOYEE_BUNDLE[k];
  const accessSummary =
    member.account_role === "owner"
      ? "Full access · billing"
      : member.account_role === "admin"
        ? "Full access"
        : [
            "Jobs",
            ...(has("use_certificates") ? ["Certs"] : []),
            "Schedule",
            ...(has("create_quotes") ? ["Quotes"] : []),
            ...(has("view_financials") ? ["Money"] : []),
          ].join(" · ");

  return (
    <>
      <tr className="group transition-colors hover:bg-canvas">
        <td className="px-2.5 py-2.5 sm:px-5">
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
            <Avatar name={member.contact_name || member.email} src={member.avatar_url} size="md" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">
                {member.contact_name || member.email}
                {member.is_self ? <span className="ml-1.5 text-[12px] font-normal text-faint">you</span> : null}
              </p>
              {/* WEB-471 — mobile stacked sub-line: the Access column is hidden below sm,
                  so surface the access summary here so it isn't lost on narrow screens. */}
              <p className="mt-0.5 truncate text-[12px] text-faint sm:hidden">{accessSummary}</p>
            </div>
          </div>
        </td>
        {/* Role pill (WEB-422) — Owner in onyx; other roles keep the working
            role <select> (WEB-413), pill-styled. Owner/self are static pills. */}
        <td className="px-2.5 py-2.5 sm:px-5">
          {member.account_role === "owner" ? (
            <span className="inline-flex items-center rounded-md bg-ink px-2 py-0.5 text-[11px] font-medium text-paper">
              Owner
            </span>
          ) : member.is_self ? (
            <span className="inline-flex items-center rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-ink">
              {role.label}
            </span>
          ) : (
            <select
              value={member.account_role}
              disabled={roleBusy}
              onChange={(e) => changeRole(e.target.value as "admin" | "employee")}
              className="rounded-md border border-line bg-paper px-2.5 py-0.5 text-[11px] font-medium text-ink outline-none focus:border-brand-400 disabled:opacity-50"
              aria-label="Change role"
            >
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
            </select>
          )}
        </td>
        <td className="hidden px-2.5 py-2.5 text-[13px] text-muted sm:px-5 md:table-cell">
          <span className="block max-w-[240px] truncate">{member.email}</span>
        </td>
        <td className="hidden whitespace-nowrap px-2.5 py-2.5 text-[13px] text-muted sm:table-cell sm:px-5">{accessSummary}</td>
        <td className="px-2.5 py-2.5 sm:px-5">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-green-600">
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-green-600" aria-hidden />
            Active
          </span>
        </td>
        {/* Mock's "Last active" is a heartbeat we don't capture web-side yet
            (team-types.ts) — show live activity as the closest real signal. */}
        <td className="hidden px-2.5 py-2.5 text-[13px] sm:px-5 lg:table-cell">
          {presence?.currentJob ? (
            <Link href={`/dashboard/jobs/${presence.currentJob.id}`} className="text-muted hover:text-ink">
              On a job
            </Link>
          ) : active > 0 ? (
            <span className="text-muted">
              {active} active {active === 1 ? "job" : "jobs"}
            </span>
          ) : (
            <span className="text-faint">Available</span>
          )}
        </td>
        <td className="px-2 py-2.5 text-right">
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
          <td colSpan={7} className="px-2.5 pb-4 pt-1 sm:px-5">
            <div className="rounded-xl border border-line bg-paper p-4">
              {/* The Employee bundle (WEB-413) — what every employee gets by default. */}
              <p className="text-[13px] font-medium text-ink">Employee access</p>
              <p className="mt-0.5 text-[12px] text-faint">
                Standard field access — Inbox, Schedule (their assigned jobs, with the value hidden), Tools and Documents.
                Money, quotes and invoices stay off unless you grant them below.
              </p>
              {/* Fine-grained overrides, grouped by area. */}
              <div className="mt-4 space-y-4">
                {CAPABILITY_GROUPS.map((group) => {
                  const caps = STAFF_CAPABILITIES.filter((c) => c.group === group.key);
                  if (caps.length === 0) return null;
                  return (
                    <div key={group.key}>
                      <p className="text-[11px] font-medium text-faint">{group.title}</p>
                      <div className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                        {caps.map((cap) => {
                          const on = perms[cap.key] ?? EMPLOYEE_BUNDLE[cap.key];
                          return (
                            <div key={cap.key} className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] text-ink">{cap.label}</p>
                                <p className="text-[12px] text-faint">{cap.description}</p>
                              </div>
                              <Switch on={on} busy={busyKey === cap.key} onToggle={() => toggle(cap.key)} label={cap.label} />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {err ? <p className="mt-3 text-[13px] text-red-600">{err}</p> : null}
            </div>
          </td>
        </tr>
      ) : err ? (
        <tr>
          <td colSpan={7} className="px-2.5 pb-2 text-[13px] text-red-600 sm:px-5">
            {err}
          </td>
        </tr>
      ) : null}
    </>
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
            className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60 sm:w-auto"
          >
            <UserPlus className="h-4 w-4" /> {invitePending ? "Sending…" : "Send invite"}
          </button>
        </form>
        {msg ? <p className={`mt-3 text-[13px] ${msg.kind === "ok" ? "text-green-600" : "text-red-600"}`}>{msg.text}</p> : null}
        <p className="mt-2 text-[12px] text-faint">
          Employees get the standard field access — Inbox, Schedule, Tools and Documents, with certificates on and money hidden.
          Fine-tune each person from their row below. Admins get full access.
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
                    className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    {resendId === inv.id ? "Resending…" : "Resend"}
                  </button>
                  <button
                    onClick={() => cancel(inv.id)}
                    disabled={cancelId === inv.id}
                    className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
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
        {/* Seatbar (WEB-422, 19-members.html) — member/invite counts + the PAYG
            "Unlimited seats" pill (accurate: pay-as-you-go has no per-seat charge). */}
        <div className="mb-3 flex flex-wrap items-center gap-2 px-0.5 text-[12px] text-muted">
          <span>
            Team · <span className="font-semibold text-ink">{staff.length}</span>{" "}
            {staff.length === 1 ? "member" : "members"}
            {invites.length ? (
              <>
                , {invites.length} invite{invites.length === 1 ? "" : "s"} pending
              </>
            ) : null}
          </span>
          <span className="inline-flex items-center rounded-md border border-green-600/40 px-2 py-0.5 text-[11px] font-semibold text-green-600">
            Unlimited seats on Pay-as-you-go
          </span>
        </div>
        {/* WEB-471 — tighter mobile padding (-mx bleed no longer exceeds the p-4 canvas
            gutter and runs columns off-canvas) + a horizontal-scroll safety net so wide
            rows scroll within the canvas instead of clipping off the edge. */}
        <div className={`-mx-2.5 ${T_WRAP} sm:-mx-5`}>
          <table className="w-full text-left">
            <thead>
              <tr className="text-[11.5px] text-faint">
                <th className="px-2.5 py-2 font-medium sm:px-5">Member</th>
                <th className="px-2.5 py-2 font-medium sm:px-5">Role</th>
                <th className="hidden px-2.5 py-2 font-medium sm:px-5 md:table-cell">Email</th>
                <th className="hidden whitespace-nowrap px-2.5 py-2 font-medium sm:table-cell sm:px-5">Access</th>
                <th className="px-2.5 py-2 font-medium sm:px-5">Status</th>
                <th className="hidden px-2.5 py-2 font-medium sm:px-5 lg:table-cell">Activity</th>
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
    </div>
  );
}
