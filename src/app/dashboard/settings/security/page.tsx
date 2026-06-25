import Link from "next/link";
import { LogOut } from "@/lib/icons";
import { getAuthContext } from "@/lib/auth";
import { signOut } from "@/app/dashboard/actions";
import { SettingsShell, SettingsSection } from "@/components/dashboard/SettingsShell";
import AccountActions from "@/components/dashboard/AccountActions";

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <SettingsShell title="Security" description="Password, sign out and your account.">
      <AccountActions email={ctx.email} />

      <SettingsSection title="Account">
        <div className="flex flex-col gap-2 text-[13px]">
          <Link href="/privacy" className="text-muted hover:text-ink">
            Privacy policy
          </Link>
          <Link href="/terms" className="text-muted hover:text-ink">
            Terms of use
          </Link>
        </div>
        <form action={signOut} className="mt-4 border-t border-line pt-4">
          <button type="submit" className="flex items-center gap-2 text-[13px] font-medium text-muted hover:text-ink">
            <LogOut className="h-[18px] w-[18px]" strokeWidth={2} /> Sign out
          </button>
        </form>
      </SettingsSection>
    </SettingsShell>
  );
}
