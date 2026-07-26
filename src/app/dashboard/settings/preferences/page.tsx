import { SettingsShell, SettingsSection, SettingRow } from "@/components/dashboard/SettingsShell";
import ThemeToggle from "@/components/dashboard/ThemeToggle";

export const dynamic = "force-dynamic";

export default function PreferencesPage() {
  return (
    <SettingsShell title="Preferences">
      <SettingsSection title="Appearance">
        <SettingRow label="Theme" description="Light, dark, or match your system.">
          <ThemeToggle />
        </SettingRow>
      </SettingsSection>
    </SettingsShell>
  );
}
