"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { CERT_CATEGORIES, CERT_TYPE_PICK, type CertType } from "@/lib/certificates-types";

/**
 * Pick a certificate type, grouped by category (CERT_CATEGORIES — the one grouping).
 *
 *   CertTypeList    the grouped list itself, for any menu or sheet.
 *   CertTypePicker  a form field: a popover on tablet / desktop, a sheet from the
 *                   bottom on a phone (below 768px), both showing the same list.
 */

export function CertTypeList({
  value,
  onPick,
  size = "menu",
  columns = false,
}: {
  value?: CertType | null;
  onPick: (type: CertType) => void;
  /** `sheet` = phone sizes (bigger type, taller rows). */
  size?: "menu" | "sheet";
  /** Two columns of categories (wide popovers). */
  columns?: boolean;
}) {
  const sheet = size === "sheet";
  return (
    <div className={columns ? "gap-x-1.5 md:columns-2" : ""}>
      {CERT_CATEGORIES.map((cat) => (
        <div key={cat.id} role="group" aria-label={cat.label} className="break-inside-avoid pb-1.5">
          <p className={sheet ? "px-3 pb-1 pt-3 text-[13px] font-medium text-faint" : "px-3 pb-1 pt-2 text-[11.5px] font-medium text-faint"}>
            {cat.label}
          </p>
          {cat.types.map((t) => {
            const pick = CERT_TYPE_PICK[t];
            const on = value === t;
            return (
              <button
                key={t}
                type="button"
                role={sheet ? undefined : "menuitemradio"}
                aria-checked={sheet ? undefined : on}
                aria-pressed={sheet ? on : undefined}
                onClick={() => onPick(t)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-canvas ${
                  sheet ? "min-h-[56px] py-2.5" : "py-2"
                } ${on ? "bg-canvas" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block font-medium text-ink ${sheet ? "text-[16px]" : "text-[13px]"}`}>{pick.name}</span>
                  <span className={`block text-faint ${sheet ? "text-[14px]" : "text-[12px]"}`}>{pick.blurb}</span>
                </span>
                {on ? <Check className={sheet ? "h-5 w-5 shrink-0 text-ink" : "h-4 w-4 shrink-0 text-ink"} /> : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

const TRIGGER =
  "flex h-[42px] w-full items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-left text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper disabled:opacity-60";

function TriggerLabel({ value }: { value: CertType }) {
  const pick = CERT_TYPE_PICK[value];
  return (
    <>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{pick.name}</span>
        <span className="text-faint"> · {pick.blurb}</span>
      </span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" />
    </>
  );
}

export default function CertTypePicker({
  value,
  onChange,
  disabled = false,
  label = "Certificate",
}: {
  value: CertType;
  onChange: (type: CertType) => void;
  disabled?: boolean;
  /** The sheet's title + the trigger's accessible name. */
  label?: string;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      {/* Phone: a sheet from the bottom. */}
      <button
        type="button"
        className={`${TRIGGER} md:hidden`}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={`${label}: ${CERT_TYPE_PICK[value].name}`}
        onClick={() => setSheetOpen(true)}
      >
        <TriggerLabel value={value} />
      </button>

      {/* Tablet + desktop: a popover anchored to the field. */}
      <Menu className="max-md:hidden">
        <MenuButton className={TRIGGER} disabled={disabled} aria-label={`${label}: ${CERT_TYPE_PICK[value].name}`}>
          <TriggerLabel value={value} />
        </MenuButton>
        <MenuItems portal align="end" width="min(600px, calc(100vw - 16px))" className="p-1.5">
          <CertTypeList value={value} onPick={onChange} columns />
        </MenuItems>
      </Menu>

      {sheetOpen ? (
        <CertTypeSheet
          title={label}
          value={value}
          onClose={() => setSheetOpen(false)}
          onPick={(t) => {
            onChange(t);
            setSheetOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function CertTypeSheet({
  title,
  value,
  onPick,
  onClose,
}: {
  title: string;
  value: CertType;
  onPick: (t: CertType) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end bg-black/30 md:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-paper pb-[env(safe-area-inset-bottom)] motion-safe:animate-[capture-sheet-up_220ms_ease-out]"
      >
        <div className="flex shrink-0 items-center justify-between px-5 pt-3">
          <p className="text-[18px] font-semibold text-ink">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors active:bg-ink/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-2 pb-3">
          <CertTypeList value={value} onPick={onPick} size="sheet" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
