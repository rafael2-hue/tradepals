import { redirect } from "next/navigation";
import Page from "@/components/dashboard/Page";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DOOR } from "@/lib/packages";
import DoorPanel from "./DoorPanel";

export const dynamic = "force-dynamic";

/**
 * Door sign-ups (founder plan, 3 October 2026). After taking £25 on Square, the
 * founder makes a one-time QR code here; the electrician scans it (/start/[token])
 * and is in Capture a minute later. Founders only (the `founders` table); not in
 * the nav — bookmark it or add it to the home screen.
 */
export default async function DoorPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");
  const supabase = await createClient();
  const { data: founder, error } = await supabase.rpc("is_founder");

  return (
    <Page breadcrumb={[{ label: "Door sign-ups" }]} title="Door sign-ups">
      {error ? (
        <p className="max-w-md text-[15px] text-muted">
          Door sign-ups aren&apos;t switched on yet. Apply the door sign-ups migration in Supabase first.
        </p>
      ) : founder !== true ? (
        <p className="max-w-md text-[15px] text-muted">This page is for the TradePals founders.</p>
      ) : (
        <DoorPanel feeGbp={DOOR.setupFeeGbp} />
      )}
    </Page>
  );
}
