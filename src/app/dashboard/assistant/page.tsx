import { getAuthContext } from "@/lib/auth";
import AssistantChat from "@/components/dashboard/AssistantChat";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1">
        <AssistantChat />
      </div>
    </div>
  );
}
