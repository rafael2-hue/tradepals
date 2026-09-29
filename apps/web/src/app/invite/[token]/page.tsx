import type { Metadata } from "next";
import InviteClient from "./InviteClient";

export const metadata: Metadata = {
  title: "You've been invited to TradePals",
  description: "Claim your lead on TradePals — the voice-first AI assistant for UK electricians.",
  robots: { index: false, follow: false },
};

type Params = { token: string };

export default async function InvitePage({ params }: { params: Promise<Params> }) {
  const { token } = await params;
  return <InviteClient token={token} />;
}
