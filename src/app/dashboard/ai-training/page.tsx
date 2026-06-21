import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getAiTraining } from "@/lib/ai-training";
import AiTrainingForm from "@/components/dashboard/AiTrainingForm";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function AiTrainingPage() {
  await requireTabAccess("/dashboard/ai-training");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const initial = await getAiTraining(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "AI training" }]}
      title="AI training"
    >
      <AiTrainingForm initial={initial} />
    </Page>
  );
}
