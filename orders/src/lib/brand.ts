/** Working name until the founder picks one. Every page reads it from here. */
export const PRODUCT_NAME = "Orderly";

/**
 * Where "Book a demo" leads: the founder's Google Calendar booking page (19 Oct 2026).
 * /book shows it beside what the call covers. NEXT_PUBLIC_BOOKING_URL overrides it.
 */
export const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL || "https://calendar.app.google/g9ZQKcRw3fE9QVrb9";
