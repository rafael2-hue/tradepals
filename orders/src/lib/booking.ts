/**
 * How /book shows the founder's scheduling page. Google Calendar booking pages and Calendly
 * have documented inline embeds, so they show inside the page; any other link (Cal.com,
 * HubSpot…) opens in a new tab from a button, which always works.
 */
export function bookingEmbed(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname === "calendar.google.com" && u.pathname.includes("/appointments/")) {
    // Google's own embed code: the schedule's page without the signed-in account path, ?gv=true.
    u.pathname = u.pathname.replace(/\/u\/\d+(?=\/)/, "");
    u.searchParams.set("gv", "true");
    return u.toString();
  }
  if (u.hostname === "calendly.com" && u.pathname.length > 1) {
    u.searchParams.set("embed_type", "Inline");
    return u.toString();
  }
  return null;
}

const isShortLink = (url: string) => {
  try {
    return new URL(url).hostname === "calendar.app.google";
  } catch {
    return false;
  }
};

/**
 * Google's share link (calendar.app.google/…) only redirects to the booking page, and only
 * the booking page itself can sit inside ours. Follow the redirect on the server; if
 * Google can't be reached, the short link comes back unchanged and /book shows the button.
 */
export async function resolveBookingUrl(url: string): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 4 && isShortLink(current); hop++) {
    try {
      const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(5000) });
      const next = res.headers.get("location");
      if (!next) break;
      current = new URL(next, current).toString();
    } catch {
      break;
    }
  }
  return current;
}
