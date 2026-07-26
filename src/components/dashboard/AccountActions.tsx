"use client";

import { useState, useTransition } from "react";
import { changePassword, deleteAccount } from "@/app/dashboard/settings/actions";
import { HeaderSlot } from "./HeaderSlot";
import { buttonClass } from "./Button";
import { toast } from "@/lib/toast";

/** Change password + delete account (WEB-57). Destructive delete needs the user
 *  to re-type their email; on success the session is cleared and we go to login. */
export default function AccountActions({ email }: { email: string }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwPending, pwStart] = useTransition();

  const [confirmEmail, setConfirmEmail] = useState("");
  const [delError, setDelError] = useState<string | null>(null);
  const [delPending, delStart] = useTransition();

  // Feedback goes through the one toast surface (rule #18), not inline text.
  function savePassword() {
    if (pw.length < 8) return toast.error("Password must be at least 8 characters.");
    if (pw !== pw2) return toast.error("Passwords don't match.");
    pwStart(async () => {
      const { error } = await changePassword(pw);
      if (error) toast.error(error);
      else {
        toast.success("Password updated.");
        setPw("");
        setPw2("");
      }
    });
  }

  function removeAccount() {
    setDelError(null);
    delStart(async () => {
      const { error } = await deleteAccount(confirmEmail);
      if (error) setDelError(error);
      else window.location.href = "/login";
    });
  }

  const FIELD =
    "h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";

  return (
    <div className="space-y-5">
      {/* Change password — the "Update password" action lives in the pinned header
          (rule #16); the inputs stay in the card. */}
      <div className="rounded-[18px] border border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Change password</h2>
        <div className="mt-3 flex flex-col gap-2.5">
          <input
            type="password"
            className={FIELD}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="New password"
            autoComplete="new-password"
          />
          <input
            type="password"
            className={FIELD}
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            placeholder="Confirm new password"
            autoComplete="new-password"
          />
        </div>
        <HeaderSlot>
          <button
            type="button"
            onClick={savePassword}
            disabled={pwPending || !pw || !pw2}
            title="Update password"
            className={buttonClass("primary")}
          >
            {pwPending ? "Saving…" : "Update password"}
          </button>
        </HeaderSlot>
      </div>

      {/* Delete account */}
      <div className="rounded-[18px] border border-red-200 bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-red-700">Delete account</h2>
        <p className="mt-1 text-[13px] text-muted">
          Permanently deletes your account and data. This can&apos;t be undone. Type{" "}
          <span className="font-medium text-ink">{email}</span> to confirm.
        </p>
        <div className="mt-3 flex flex-col gap-2.5">
          <input
            type="email"
            className={FIELD}
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder="Your email"
            autoComplete="off"
          />
          <button
            onClick={removeAccount}
            disabled={delPending || confirmEmail.trim().toLowerCase() !== email.toLowerCase()}
            className="h-[44px] self-start rounded-xl bg-red-600 px-5 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {delPending ? "Deleting…" : "Delete my account"}
          </button>
          {delError ? <p className="text-[13px] text-red-600">{delError}</p> : null}
        </div>
      </div>
    </div>
  );
}
