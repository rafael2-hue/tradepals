/** Working name until the founder picks one. Every page reads it from here. */
export const PRODUCT_NAME = "Orderly";

/**
 * Where "Book a demo" leads: the founder's scheduling page (a Google Calendar booking
 * page, Calendly or Cal.com). /book shows it beside what the call covers.
 */
export const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL ?? "";
