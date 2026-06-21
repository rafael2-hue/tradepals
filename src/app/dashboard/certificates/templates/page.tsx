import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listBlueprints } from "@/lib/cert-templates";
import TemplatesManager from "@/components/dashboard/TemplatesManager";

export const dynamic = "force-dynamic";

export default async function CertTemplatesPage() {
  await requireTabAccess("/dashboard/certificates");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const blueprints = await listBlueprints(ctx);

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
      <Link href="/dashboard/certificates" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Certificates
      </Link>
      <header className="mb-6 mt-4">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">My templates</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Reusable certificate + form layouts. Create one by scanning a blank form here; fill them in on the app.
        </p>
      </header>

      <div className="max-w-3xl">
        <TemplatesManager blueprints={blueprints} />
      </div>
    </div>
  );
}
