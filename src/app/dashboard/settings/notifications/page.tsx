import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

// WEB-280 — the notification preferences UI was a "coming soon" placeholder, so it's
// removed from the settings nav for launch. Redirect any direct/bookmarked hit back to
// Settings rather than show a dead page. The real page returns with the comms epic (WEB-266),
// which wires per-channel (email / push × jobs / payments / team) delivery.
export default function NotificationsPage() {
  redirect("/dashboard/settings");
}
