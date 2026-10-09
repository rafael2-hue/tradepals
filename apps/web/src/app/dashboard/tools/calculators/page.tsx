import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import CalculatorsTool from "@/components/dashboard/CalculatorsTool";

export const dynamic = "force-dynamic";

export default async function CalculatorsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Calculators" }]}
      title="Calculators"
    >
      <CalculatorsTool />
    </Page>
  );
}
