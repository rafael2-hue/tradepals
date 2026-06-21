import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import InboxList from "@/components/dashboard/InboxList";
import PageHeader from "@/components/dashboard/PageHeader";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const inbox = await getInbox(ctx);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          breadcrumb={[{ label: "Inbox" }]}
          title="Inbox"
          titleAccessory={
            inbox.unreadCount > 0 ? (
              <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[12px] font-medium text-white">
                {inbox.unreadCount}
              </span>
            ) : null
          }
        />
        <div className="mt-5">
          <InboxList messages={inbox.messages} notes={inbox.notes} />
        </div>
      </div>
    </div>
  );
}
