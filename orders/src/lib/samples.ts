/**
 * Sample price lists from different trades, each laid out the way that trade's lists
 * usually are, so the importer can be shown to any distributor (/new?sample=<id>).
 * The businesses are made up.
 */
export const SAMPLES = [
  { id: "building", file: "/samples/building-merchant.csv", label: "Building merchant", name: "Hartwell Building Supplies" },
  { id: "food", file: "/samples/cafe-supplies.csv", label: "Food & drink", name: "Northside Café Supplies" },
  { id: "cleaning", file: "/samples/cleaning-hygiene.csv", label: "Cleaning & hygiene", name: "Clearbrook Hygiene" },
  { id: "electrical", file: "/samples/electrical-wholesaler.csv", label: "Electrical", name: "Brightline Electrical" },
  { id: "motor", file: "/samples/motor-factor.csv", label: "Motor parts", name: "Redfern Motor Factors" },
  { id: "beauty", file: "/samples/hair-beauty.csv", label: "Hair & beauty", name: "Vela Salon Wholesale" },
] as const;

export type SampleId = (typeof SAMPLES)[number]["id"];
