import { Bell } from "@/lib/icons";
import { SettingsShell, SettingsSection } from "@/components/dashboard/SettingsShell";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <SettingsShell title="Notifications" description="Choose what you're notified about.">
      <SettingsSection>
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <Bell className="h-7 w-7 text-faint" />
          <p className="text-[13px] font-medium text-ink">Notification settings are coming soon</p>
          <p className="max-w-sm text-[13px] text-faint">
            You&apos;ll be able to control email and push alerts for new enquiries, payments and team activity here.
          </p>
        </div>
      </SettingsSection>
    </SettingsShell>
  );
}
