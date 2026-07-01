"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Merge, ArrowRight, Loader2 } from "@/lib/icons";
import { mergeContacts } from "@/app/dashboard/customers/actions";

/**
 * De-dupe warning on the customer detail (WEB-245). Shown when another contact
 * matches this one's name / phone / email — offers Open or Merge-into-this.
 */
export default function DuplicateWarning({
  contactId,
  duplicates,
}: {
  contactId: string;
  duplicates: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (duplicates.length === 0) return null;
  const first = duplicates[0];

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
      <p className="text-[13px] font-medium text-amber-900">
        Possible duplicate{duplicates.length > 1 ? "s" : ""}: {duplicates.map((d) => d.name).join(", ")}
      </p>
      <p className="mt-0.5 text-[12px] text-amber-800">This matches an existing customer&apos;s name, phone or email.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link
          href={`/dashboard/customers/c:${first.id}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
        >
          <ArrowRight className="h-3.5 w-3.5" /> Open {first.name}
        </Link>
        <button
          onClick={() => start(async () => {
            await mergeContacts(contactId, first.id);
            router.refresh();
          })}
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[12px] font-medium text-paper transition-colors hover:bg-ink-700 disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Merge className="h-3.5 w-3.5" />} Merge into this
        </button>
      </div>
    </div>
  );
}
