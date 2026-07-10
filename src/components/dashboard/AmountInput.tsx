"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";

/**
 * Shared money / decimal input (WEB-304). Fixes the app-wide bug where numeric
 * fields stored a `Number()` on every keystroke — so you couldn't type "12." or
 * "1,250" (the trailing "." was coerced away, and "," gave NaN).
 *
 * Instead it keeps the raw **text** while you type (digits + a single "."; commas
 * and stray chars are stripped as you go) and only parses to a number **on blur**,
 * clamping to `decimals` places (and any min/max). Use `inputMode="decimal"`, never
 * `type="number"` (which itself rejects ",").
 */
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode" | "min" | "max"> & {
  value: number | null | undefined;
  onChange: (value: number) => void;
  /** Max decimal places kept on blur. `0` = integer only. Default 2. */
  decimals?: number;
  min?: number;
  max?: number;
  allowNegative?: boolean;
  /** Emit `NaN` (not 0) when left blank, so the caller can store `undefined`. */
  keepEmpty?: boolean;
};

function toText(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v) || v === 0) return "";
  return String(v);
}

export default function AmountInput({
  value,
  onChange,
  decimals = 2,
  min,
  max,
  allowNegative = false,
  keepEmpty = false,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [text, setText] = useState(() => toText(value));
  const editing = useRef(false);

  // Re-sync from the external value only when the user isn't actively typing,
  // so a parent recompute (e.g. a running total) doesn't clobber in-progress text.
  useEffect(() => {
    if (!editing.current) setText(toText(value));
  }, [value]);

  const allowDecimal = decimals !== 0;

  function sanitize(raw: string): string {
    // WEB-304 — commas stay VISIBLE while typing (stripping them per keystroke
    // read as "the field rejects ,"); they're resolved to thousands/decimal at
    // commit. Only £, spaces and letters are dropped as you type.
    let s = raw.replace(/[^0-9.,\-]/g, "");
    if (allowNegative) {
      const neg = s.startsWith("-");
      s = (neg ? "-" : "") + s.replace(/-/g, "");
    } else {
      s = s.replace(/-/g, "");
    }
    if (!allowDecimal) {
      s = s.replace(/[.,]/g, "");
    } else {
      const dot = s.indexOf(".");
      if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
    }
    return s;
  }

  function commit() {
    editing.current = false;
    let raw = text.trim();
    // Resolve commas: alongside a "." (or repeated) they're thousands
    // separators; a lone "," with 1-2 trailing digits is a decimal ("12,50").
    if (raw.includes(",")) {
      const lone = raw.indexOf(",") === raw.lastIndexOf(",");
      if (lone && !raw.includes(".") && /,\d{1,2}$/.test(raw)) raw = raw.replace(",", ".");
      else raw = raw.replace(/,/g, "");
    }
    if (raw === "" || raw === "-" || raw === "." || raw === ",") {
      setText("");
      onChange(keepEmpty ? NaN : 0);
      return;
    }
    let n = parseFloat(raw);
    if (Number.isNaN(n)) {
      setText("");
      onChange(keepEmpty ? NaN : 0);
      return;
    }
    const f = Math.pow(10, decimals);
    n = Math.round(n * f) / f;
    if (typeof min === "number") n = Math.max(min, n);
    if (typeof max === "number") n = Math.min(max, n);
    setText(toText(n));
    onChange(n);
  }

  return (
    <input
      {...rest}
      inputMode="decimal"
      value={text}
      onFocus={(e) => {
        editing.current = true;
        onFocus?.(e);
      }}
      onChange={(e) => setText(sanitize(e.target.value))}
      onBlur={(e) => {
        commit();
        onBlur?.(e);
      }}
    />
  );
}
