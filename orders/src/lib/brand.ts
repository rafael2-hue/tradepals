/** Working name until the founder picks one. Every page reads it from here. */
export const PRODUCT_NAME = "Orderly";

/**
 * Where "Book a demo" leads: the founder's Google Calendar booking page (19 Oct 2026), shown
 * inside /book beside what the call covers. This is the page the founder's share link
 * (calendar.app.google/g9ZQKcRw3fE9QVrb9) redirects to; the full URL is the one Google lets
 * other sites embed. NEXT_PUBLIC_BOOKING_URL overrides it (a share link works too: /book
 * follows its redirect).
 */
export const BOOKING_URL =
  process.env.NEXT_PUBLIC_BOOKING_URL ||
  "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2xTg-vEUmlEvm6U16v6eRM73NE3CTT25Eyd9G2CMEAwx9htomj6Ab32Xxr0cCf03-0C1Lb8D_T";
