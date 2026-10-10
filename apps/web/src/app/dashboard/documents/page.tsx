import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The Document Folder was removed (founder, 9 Oct 2026): files live on their job (the
 * job's Photos tab, the customer and project pages). Old links land on the Inbox.
 * actions.ts stays — job attachments, Capture photos and the tools still store files.
 */
export default function DocumentsPage() {
  redirect("/dashboard");
}
