import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import InboxList from "@/components/dashboard/InboxList";
import { TYPE } from "@/lib/type-scale";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const inbox = await getInbox(ctx);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex items-center gap-3">
          <h1 className={`${TYPE.pageTitle} text-ink`}>Inbox</h1>
          {inbox.unreadCount > 0 ? (
            <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[12px] font-medium text-white">
              {inbox.unreadCount}
            </span>
          ) : null}
        </div>
        <InboxList messages={inbox.messages} notes={inbox.notes} />
      </div>
    </div>
  );
}
