/**
 * How /book shows the founder's scheduling page. Google Calendar booking pages and Calendly
 * have documented inline embeds, so they show inside the page; any other link (a Google
 * short link, Cal.com, HubSpot…) opens in a new tab from a button, which always works.
 */
export function bookingEmbed(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname === "calendar.google.com" && u.pathname.includes("/appointments/")) {
    u.searchParams.set("gv", "true");
    return u.toString();
  }
  if (u.hostname === "calendly.com" && u.pathname.length > 1) {
    u.searchParams.set("embed_type", "Inline");
    return u.toString();
  }
  return null;
}
