"use client";

import { useState } from "react";
import { Eye, EyeSlash } from "@/lib/icons";

/**
 * WEB-417 — the auth password input with a show/hide eye toggle. Used across
 * signup, login and reset. Owns the field styling so the three screens stay in
 * lockstep (matches the plain `FIELD` look, minus its right padding to leave
 * room for the eye button). Blue stays money-only — the toggle is neutral.
 */
const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas pl-4 pr-11 text-[15px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";

export default function PasswordField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={FIELD} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-faint transition-colors hover:text-ink"
      >
        {show ? <EyeSlash size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
