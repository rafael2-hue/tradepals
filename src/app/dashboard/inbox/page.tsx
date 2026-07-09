import { getAuthContext } from "@/lib/auth";
import { getInbox, INBOX_JOB_PAGE, INBOX_MAX_JOBS } from "@/lib/inbox";
import { getProjectInboxThreads } from "@/lib/project-comments";
import InboxView from "@/components/dashboard/InboxView";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ threads?: string }> }) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  // "Load older conversations" grows the job window via ?threads=<n> (WEB-331).
  const sp = await searchParams;
  const jobLimit = Math.min(Math.max(Number(sp.threads) || INBOX_JOB_PAGE, INBOX_JOB_PAGE), INBOX_MAX_JOBS);
  const [inbox, projectThreads] = await Promise.all([getInbox(ctx, { jobLimit }), getProjectInboxThreads(ctx.userId)]);

  return (
    <>
      {/* Email is Gmail-backed (no postgres table); this surfaces in-app project comments live. */}
      <RealtimeRefresh subs={[{ table: "messages" }, { table: "project_comments" }]} />
      <InboxView
        threads={inbox.threads}
        unreadCount={inbox.unreadCount}
        projectThreads={projectThreads}
        jobLimit={jobLimit}
        hasMoreThreads={inbox.hasMore}
      />
    </>
  );
}
