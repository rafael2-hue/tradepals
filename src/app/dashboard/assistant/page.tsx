import { getAuthContext } from "@/lib/auth";
import AssistantChat from "@/components/dashboard/AssistantChat";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Assistant</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Ask about your jobs, money and certificates — it reads your account. Taking actions is coming soon.
        </p>
      </header>

      <div className="max-w-3xl">
        <AssistantChat />
      </div>
    </div>
  );
}
