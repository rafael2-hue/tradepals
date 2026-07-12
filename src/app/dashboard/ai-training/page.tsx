import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { getAiTraining } from "@/lib/ai-training";
import AiTrainingForm from "@/components/dashboard/AiTrainingForm";
import Page from "@/components/dashboard/Page";
import { HeaderSlotProvider, HeaderSlotTarget } from "@/components/dashboard/HeaderSlot";

export const dynamic = "force-dynamic";

export default async function AiTrainingPage() {
  await requireTabAccess("/dashboard/ai-training");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const initial = await getAiTraining(ctx);

  // The form's "Save changes" portals into the pinned header (rule #16 · WEB-377).
  return (
    <HeaderSlotProvider>
      <Page
        breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: "AI training" }]}
        title="AI training"
        actions={<HeaderSlotTarget />}
      >
        <AiTrainingForm initial={initial} />
      </Page>
    </HeaderSlotProvider>
  );
}
