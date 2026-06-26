import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import { getProjectInboxThreads } from "@/lib/project-comments";
import InboxView from "@/components/dashboard/InboxView";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const [inbox, projectThreads] = await Promise.all([getInbox(ctx), getProjectInboxThreads(ctx.userId)]);

  return <InboxView threads={inbox.threads} unreadCount={inbox.unreadCount} projectThreads={projectThreads} />;
}
