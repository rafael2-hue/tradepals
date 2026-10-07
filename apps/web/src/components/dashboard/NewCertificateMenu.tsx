"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { buttonClass } from "./Button";
import { CertTypeList } from "./CertTypePicker";
import { createEmptyCertificate } from "@/app/dashboard/certificates/actions";
import type { CertType } from "@/lib/certificates-types";
import { toast } from "@/lib/toast";

/**
 * New-certificate picker (WEB-298) — create any cert type on web, grouped by the
 * shared certificate categories (CERT_CATEGORIES). Standard types open the
 * EICR-style editor; specialist types open the spec-driven editor. Both land on the
 * new cert's page.
 */
export default function NewCertificateMenu() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function create(type: CertType) {
    start(async () => {
      const res = await createEmptyCertificate(type);
      if (res.id) router.push(`/dashboard/certificates/${res.id}`);
      else if (res.error) toast.error(res.error);
    });
  }

  return (
    <Menu>
      <MenuButton disabled={pending} className={buttonClass("primary")}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />} New
        <span className="max-md:hidden">certificate</span>
      </MenuButton>
      <MenuItems align="end" width="min(300px, calc(100vw - 16px))" portal className="p-1.5">
        <CertTypeList onPick={create} />
      </MenuItems>
    </Menu>
  );
}
