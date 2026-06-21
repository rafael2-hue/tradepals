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
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
<AiTrainingForm initial={initial} />
    </div>
  );
}
