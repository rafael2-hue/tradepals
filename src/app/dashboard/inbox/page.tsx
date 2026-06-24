import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import InboxView from "@/components/dashboard/InboxView";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const inbox = await getInbox(ctx);

  return <InboxView threads={inbox.threads} unreadCount={inbox.unreadCount} />;
}
