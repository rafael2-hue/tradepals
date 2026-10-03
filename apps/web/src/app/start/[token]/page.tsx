import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import { createClient } from "@/lib/supabase/server";
import { checkPass } from "../actions";
import StartForm from "./StartForm";

export const dynamic = "force-dynamic";

const MESSAGE = {
  used: "This code has already been used.",
  expired: "This code has expired.",
  unknown: "This code isn't recognised.",
  unavailable: "Sign-up isn't available right now.",
} as const;

/** The page a door sign-up QR code opens (see ../actions.ts). */
export default async function StartPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const status = await checkPass(token);

  if (status !== "ok") {
    return (
      <AuthShell>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">{MESSAGE[status]}</h1>
        <p className="mt-2 text-[15px] text-muted">Ask for a new code, or log in if you already have an account.</p>
        <Link
          href="/login"
          className="mt-7 inline-flex h-[50px] w-full items-center justify-center rounded-xl border border-line bg-paper text-[15px] font-medium text-ink shadow-button"
        >
          Log in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <StartForm token={token} signedInAs={user?.email ?? null} />
    </AuthShell>
  );
}
