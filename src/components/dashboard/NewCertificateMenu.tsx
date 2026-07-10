"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { createEmptyCertificate } from "@/app/dashboard/certificates/actions";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";

/**
 * New-certificate picker (WEB-298) — create any cert type on web. Standard types
 * open the EICR-style editor; specialist types (PAT / fire alarm / emergency
 * lighting / EV) open the spec-driven editor. Both land on the new cert's page.
 */
const STANDARD: CertType[] = ["eicr", "eic", "meiwc"];
const SPECIALIST: CertType[] = ["pat", "fire_alarm", "emergency_lighting", "ev_charger"];
// Renewables + grid notification (WEB-356) — same spec-driven editor.
const RENEWABLES: CertType[] = ["solar_pv", "battery_storage", "dno_notification"];

export default function NewCertificateMenu() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function create(type: CertType) {
    start(async () => {
      const res = await createEmptyCertificate(type);
      if (res.id) router.push(`/dashboard/certificates/${res.id}`);
    });
  }

  return (
    <Menu>
      <MenuButton
        disabled={pending}
        className="inline-flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} New certificate
      </MenuButton>
      <MenuItems align="end" width={280} portal className="p-1.5">
        <p className="px-3 pb-1 pt-1.5 text-[11px] font-medium text-faint">Standard</p>
        {STANDARD.map((t) => <Item key={t} type={t} onPick={create} />)}
        <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-faint">Specialist</p>
        {SPECIALIST.map((t) => <Item key={t} type={t} onPick={create} />)}
        <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-faint">Renewables & DNO</p>
        {RENEWABLES.map((t) => <Item key={t} type={t} onPick={create} />)}
      </MenuItems>
    </Menu>
  );
}

function Item({ type, onPick }: { type: CertType; onPick: (t: CertType) => void }) {
  const meta = CERT_TYPE_META[type];
  return (
    <button type="button" onClick={() => onPick(type)} className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-canvas">
      <span className="text-[13px] font-medium text-ink">{meta.label}</span>
      <span className="text-[12px] text-faint">{meta.full}</span>
    </button>
  );
}
