import { getAuthContext } from "@/lib/auth";
import { getInbox } from "@/lib/inbox";
import InboxList from "@/components/dashboard/InboxList";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const inbox = await getInbox(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Inbox" }]}
      title="Inbox"
      titleAccessory={
        inbox.unreadCount > 0 ? (
          <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[12px] font-medium text-white">
            {inbox.unreadCount}
          </span>
        ) : null
      }
    >
      <div className="mx-auto max-w-3xl">
        <InboxList messages={inbox.messages} notes={inbox.notes} />
      </div>
    </Page>
  );
}
