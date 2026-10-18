/**
 * Sample price lists from the trades the product is sold to (wholesalers whose customers
 * are contractors who quote and invoice jobs), each laid out the way that trade's lists
 * usually are. The importer opens one from /new?sample=<id>, and /demo runs a contractor's
 * paid invoice through each. The businesses are made up.
 */
export const SAMPLES = [
  { id: "electrical", file: "/samples/electrical-wholesaler.csv", label: "Electrical", name: "Brightline Electrical" },
  { id: "plumbing", file: "/samples/plumbing-heating.csv", label: "Plumbing & heating", name: "Northgate Plumbing & Heating" },
  { id: "building", file: "/samples/building-merchant.csv", label: "Building", name: "Hartwell Building Supplies" },
] as const;

export type SampleId = (typeof SAMPLES)[number]["id"];
