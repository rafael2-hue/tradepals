import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import { CALCULATOR_TOOLS, ToolGrid } from "@/components/dashboard/ToolsCatalog";
import { OldCalculatorLink } from "@/components/dashboard/CalculatorView";

export const dynamic = "force-dynamic";

/** The calculators, each opening its own page — and where a calculator's back arrow leads. */
export default async function CalculatorsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Calculators" }]}
      title="Calculators"
    >
      <OldCalculatorLink />
      <ToolGrid tools={CALCULATOR_TOOLS} />
    </Page>
  );
}
