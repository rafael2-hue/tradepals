import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AiTrainingPage() {
  await requireTabAccess("/dashboard/ai-training");
  return (
    <ComingSoon
      title="AI training"
      ticket="WEB-33"
      blurb="Tune the pricing, services, rules and certifications behind your AI quotes — with the room a desktop affords."
    />
  );
}
