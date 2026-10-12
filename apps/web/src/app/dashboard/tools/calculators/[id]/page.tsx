import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { getCalculator } from "@/lib/calculators";
import Page from "@/components/dashboard/Page";
import CalculatorView from "@/components/dashboard/CalculatorView";

export const dynamic = "force-dynamic";

/** One calculator, on its own page (founder, 12 Oct 2026). */
export default async function CalculatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const calc = getCalculator(id);
  if (!calc) notFound();
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[
        { label: "Workspace" },
        { label: "More tools", href: "/dashboard/tools" },
        { label: "Calculators", href: "/dashboard/tools/calculators" },
        { label: calc.name },
      ]}
      title={calc.name}
    >
      <CalculatorView key={calc.id} id={calc.id} />
    </Page>
  );
}
