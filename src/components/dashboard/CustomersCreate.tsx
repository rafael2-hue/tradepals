"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "@/lib/icons";
import { createEmptyContact } from "@/app/dashboard/customers/actions";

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
    <button
      type="button"
      onClick={create}
      disabled={pending}
      title="Create a new customer"
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-medium text-white shadow-button transition-colors hover:bg-ink-700 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" strokeWidth={2} />}
      Create A New Customer
    </button>
  );
}
