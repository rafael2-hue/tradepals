import { redirect } from "next/navigation";

// Settings landing → the first section. The grouped settings nav lives in the
// sidebar (WEB-174); each section is its own route under /dashboard/settings/*.
export default function SettingsIndex() {
  redirect("/dashboard/settings/profile");
}
