import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getAiTraining } from "@/lib/ai-training";
import AiTrainingForm from "@/components/dashboard/AiTrainingForm";

export const dynamic = "force-dynamic";

export default async function AiTrainingPage() {
  await requireTabAccess("/dashboard/ai-training");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const initial = await getAiTraining(ctx);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">AI Training</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          The pricing brain behind your AI quotes — set how you charge and how you work, and every quote follows it.
          Saves to the same place the app reads.
        </p>
      </header>

      <AiTrainingForm initial={initial} />
    </div>
  );
}
