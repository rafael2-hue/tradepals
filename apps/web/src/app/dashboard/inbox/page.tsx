import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import { getProjectInboxThreads } from "@/lib/project-comments";
import InboxView from "@/components/dashboard/InboxView";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";
// Create job reads the email with the AI and saves its photos onto the job (job-from-email).
export const maxDuration = 60;

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string; q?: string; open?: string }>;
}) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  // Pagination (WEB-414): `?before=<epoch-ms>` walks the activity cursor back a page
  // at a time ("Load older"); `?q` runs the message/note search server-side across
  // every page. Both live in the URL so router.refresh (reply, mark-read) preserves
  // the loaded depth + active search.
  const sp = await searchParams;
  const before = sp.before && Number.isFinite(Number(sp.before)) ? Number(sp.before) : null;
  const query = (sp.q ?? "").trim();
  const [inbox, projectThreads] = await Promise.all([
    getInbox(ctx, { before, query }),
    getProjectInboxThreads(ctx.userId),
  ]);

  return (
    <>
      {/* Email is Gmail-backed (no postgres table); this surfaces in-app messages,
          job-notes and project comments live. */}
      <RealtimeRefresh subs={[{ table: "messages" }, { table: "job_notes" }, { table: "project_comments" }]} />
      {/* Keyed by ?open, so a notification tapped while already in the Inbox opens its thread. */}
      <InboxView
        key={sp.open ?? "inbox"}
        threads={inbox.threads}
        unreadCount={inbox.unreadCount}
        projectThreads={projectThreads}
        hasMore={inbox.hasMore}
        nextCursor={inbox.nextCursor}
        query={query}
        initialOpen={sp.open ?? null}
      />
    </>
  );
}
