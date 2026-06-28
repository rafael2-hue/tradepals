"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";

/**
 * Preferred-contact picker on the customer detail (WEB-249) — call / sms / whatsapp
 * / email. Comms are out-of-app, so this tells the electrician how to reach them.
 */
const OPTIONS = ["call", "sms", "whatsapp", "email"];

export default function PreferredContactPicker({
  value,
  onSave,
}: {
  value: string | null;
  onSave: (v: string) => Promise<void>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function set(v: string) {
    start(async () => {
      await onSave(v === value ? "" : v);
      router.refresh();
    });
  }

  return (
    <Menu>
      <MenuButton
        disabled={pending}
        className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50"
      >
        {value ? (
          <span className="capitalize">{value}</span>
        ) : (
          <span className="flex items-center gap-1.5 text-faint">
            <Plus className="h-3.5 w-3.5" /> Add
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-faint" />
      </MenuButton>
      <MenuItems align="start" width={180}>
        {OPTIONS.map((o) => (
          <button
            key={o}
            onClick={() => set(o)}
            className="flex w-full items-center justify-between px-4 py-2 text-[13px] capitalize text-muted hover:bg-canvas hover:text-ink"
          >
            {o}
            {value === o ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
          </button>
        ))}
      </MenuItems>
    </Menu>
  );
}
