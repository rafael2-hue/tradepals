import type { Metadata } from "next";
import BranchBoard from "@/components/branch/BranchBoard";
import AppToaster from "@/components/dashboard/AppToaster";
import { loadBoard } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "TradePals board",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * A branch's counter board (founder, 14 Oct 2026): /branch/<board_token>. No sign-in —
 * the link is the key, so it stays on the counter computer and nowhere public.
 */
export default async function BranchBoardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadBoard(token);
  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div className="max-w-sm text-center">
          <p className="text-[17px] font-semibold text-ink">This board link isn&apos;t working</p>
          <p className="mt-2 text-[14px] text-muted">Check the address, or ask TradePals for your branch&apos;s board link.</p>
        </div>
      </main>
    );
  }
  return (
    <>
      <BranchBoard token={token} initial={data} renderedAt={Date.now()} />
      <AppToaster />
    </>
  );
}
