import { getAuthContext } from "@/lib/auth";
import TestsTool from "@/components/dashboard/TestsTool";

export const dynamic = "force-dynamic";

/**
 * Tests tool (WEB-83 · WEB-363). The selected test type lives in the `?type=` query
 * param so the breadcrumb ("… › Tests › Emergency lighting") navigates naturally and
 * clicking "Tests" returns to the picker. TestsTool composes the shared <Page> shell.
 */
export default async function TestsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const today = new Date().toISOString().slice(0, 10);
  const { type } = await searchParams;

  return <TestsTool typeId={type ?? null} userId={ctx.userId} engineer={ctx.contactName || ""} today={today} />;
}
