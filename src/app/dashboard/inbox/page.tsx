import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import { getProjectInboxThreads } from "@/lib/project-comments";
import InboxView from "@/components/dashboard/InboxView";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const [inbox, projectThreads] = await Promise.all([getInbox(ctx), getProjectInboxThreads(ctx.userId)]);

  return (
    <>
      {/* Email is Gmail-backed (no postgres table); this surfaces in-app project comments live. */}
      <RealtimeRefresh subs={[{ table: "messages" }, { table: "project_comments" }]} />
      <InboxView threads={inbox.threads} unreadCount={inbox.unreadCount} projectThreads={projectThreads} />
    </>
  );
}
