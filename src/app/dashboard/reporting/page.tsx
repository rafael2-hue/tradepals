import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ReportingPage() {
  await requireTabAccess("/dashboard/reporting");
  return (
    <ComingSoon
      title="Reporting & analytics"
      ticket="WEB-34"
      blurb="Revenue, outstanding, conversion and per-staff performance over time. Depth scales up the package ladder."
    />
  );
}
