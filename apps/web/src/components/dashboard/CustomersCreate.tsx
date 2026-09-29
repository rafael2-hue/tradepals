"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyContact } from "@/app/dashboard/customers/actions";
import Button from "./Button";

/**
 * "Create A New Customer" header button (WEB-250). Creates an empty, editable
 * customer and lands on its detail page (WEB-242) — the Jobs pattern, no separate
 * form. Onyx primary, mirrors JobsCreate / ProjectsCreate.
 */
export default function CustomersCreate() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function create() {
    start(async () => {
      const r = await createEmptyContact();
      if (r.id) router.push(`/dashboard/customers/c:${r.id}`);
    });
  }

  return (
    <Button variant="primary" onClick={create} disabled={pending} title="Create a new customer" aria-label="Create a new customer">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
      {/* WEB-471 — label collapses to the icon on mobile so the header cluster never overflows. */}
      <span className="hidden sm:inline">Create A New Customer</span>
    </Button>
  );
}
