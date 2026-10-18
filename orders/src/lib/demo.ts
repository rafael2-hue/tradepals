import type { Catalogue } from "@/lib/catalogue";
import type { Branch } from "@/lib/orders";
import type { SampleId } from "@/lib/samples";

/**
 * The live demo (/demo): for each sample wholesaler, its branches and one contractor's
 * invoice written the way contractors write them ("2.5mm T&E cable 100m"), with a
 * labour line and an item the wholesaler doesn't list, so the demo shows what's left
 * out and what goes to the branch to check. Everyone here is made up.
 */

export type DemoInvoice = {
  contractor: string;
  account: string;
  customer: string;
  job: string;
  number: string;
  /** The contractor's own prices to their customer, ex VAT. */
  lines: { description: string; quantity: number; price: number }[];
};

export type DemoSetup = { branches: Branch[]; branch: string; invoice: DemoInvoice };

/** The import hands its catalogue to the demo in sessionStorage under this key. */
export const HANDOFF_KEY = "orderly:catalogue";
export type Handoff = { name: string; catalogue: Catalogue };

export const DEMO: Record<SampleId, DemoSetup> = {
  electrical: {
    branches: [
      { code: "LDS", name: "Leeds" },
      { code: "BFD", name: "Bradford" },
      { code: "WKF", name: "Wakefield" },
    ],
    branch: "LDS",
    invoice: {
      contractor: "Sparks & Co Electrical",
      account: "SPARKS01",
      customer: "14 Elm Road, Leeds",
      job: "Rewire, 3-bed semi",
      number: "INV-2041",
      lines: [
        { description: "2.5mm T&E cable 100m", quantity: 2, price: 96 },
        { description: "1.5mm T&E 100m", quantity: 1, price: 65 },
        { description: "6mm twin & earth 50m", quantity: 1, price: 125 },
        { description: "Consumer unit 14 way dual RCD", quantity: 1, price: 145 },
        { description: "MCB 32A type B", quantity: 2, price: 9.5 },
        { description: "MCB 6A B type", quantity: 3, price: 7.5 },
        { description: "Double switched socket brushed steel", quantity: 12, price: 8.5 },
        { description: "Fire rated downlight warm white", quantity: 10, price: 16 },
        { description: "221 lever connectors 3 way", quantity: 1, price: 14 },
        { description: "Mains smoke alarm interlinked", quantity: 3, price: 38 },
        { description: "Labour: rewire, 3 days", quantity: 1, price: 1650 },
        { description: "Electrical installation certificate", quantity: 1, price: 150 },
      ],
    },
  },
  plumbing: {
    branches: [
      { code: "STK", name: "Stockport" },
      { code: "MAN", name: "Manchester" },
      { code: "SAL", name: "Salford" },
    ],
    branch: "STK",
    invoice: {
      contractor: "Hollis Heating & Plumbing",
      account: "HOLLIS02",
      customer: "45 Brook Lane, Stockport",
      job: "Combi swap and two radiators",
      number: "INV-0877",
      lines: [
        { description: "Combi boiler 30kW", quantity: 1, price: 1395 },
        { description: "Horizontal flue kit", quantity: 1, price: 95 },
        { description: "Magnetic system filter 22mm", quantity: 1, price: 110 },
        { description: "Central heating inhibitor 1L", quantity: 1, price: 22 },
        { description: "System cleanser 1L", quantity: 1, price: 20 },
        { description: "Double panel radiator 600 x 1000mm", quantity: 2, price: 115 },
        { description: "TRV 15mm", quantity: 2, price: 24 },
        { description: "22mm copper tube 3m", quantity: 4, price: 45 },
        { description: "Compression elbow 22mm", quantity: 6, price: 4.5 },
        { description: "Isolating valve 15mm", quantity: 2, price: 3 },
        { description: "PTFE tape", quantity: 1, price: 6 },
        { description: "Smart thermostat", quantity: 1, price: 165 },
        { description: "Labour: boiler swap and radiators, 2 days", quantity: 1, price: 950 },
        { description: "Gas safety certificate", quantity: 1, price: 85 },
      ],
    },
  },
  building: {
    branches: [
      { code: "DBY", name: "Derby" },
      { code: "NOT", name: "Nottingham" },
      { code: "LEI", name: "Leicester" },
    ],
    branch: "DBY",
    invoice: {
      contractor: "Fieldway Builders",
      account: "FIELD07",
      customer: "8 Mill Street, Derby",
      job: "Loft conversion: stud walls and boarding",
      number: "INV-3312",
      lines: [
        { description: "CLS timber 38 x 89mm 2.4m", quantity: 24, price: 5.5 },
        { description: "Plasterboard tapered edge 12.5mm", quantity: 14, price: 14 },
        { description: "PIR insulation board 100mm", quantity: 8, price: 58 },
        { description: "Multi-finish plaster 25kg", quantity: 4, price: 15 },
        { description: "Woodscrews 5 x 70mm", quantity: 2, price: 12 },
        { description: "OSB3 board 18mm", quantity: 6, price: 32 },
        { description: "Insulated loft hatch", quantity: 1, price: 95 },
        { description: "Skip hire", quantity: 1, price: 280 },
        { description: "Labour: carpentry and boarding, 4 days", quantity: 1, price: 1600 },
      ],
    },
  },
};

/**
 * A contractor's invoice made from the wholesaler's own catalogue (after an import), so a
 * prospect sees their own products routed: six priced products from across the list, a
 * size or colour each, the contractor's 30% on top, and a labour line.
 */
export function invoiceFromCatalogue(catalogue: Catalogue): DemoInvoice {
  const priced = catalogue.products.filter((p) => p.variants.some((v) => v.price !== null));
  const step = Math.max(1, Math.floor(priced.length / 6));
  const picks = priced.filter((_, i) => i % step === 0).slice(0, 6);
  const quantities = [2, 1, 4, 6, 3, 10];
  return {
    contractor: "A contractor on your trade account",
    account: "DEMO01",
    customer: "Their customer",
    job: "A job using your products",
    number: "INV-1001",
    lines: [
      ...picks.map((p, i) => {
        const v = p.variants.find((x) => x.price !== null)!;
        return {
          description: [p.name, ...p.options.map((o) => v.options[o.name]).filter(Boolean)].join(" "),
          quantity: quantities[i],
          price: Math.round(v.price! * 1.3 * 100) / 100,
        };
      }),
      { description: "Labour, 1 day", quantity: 1, price: 450 },
    ],
  };
}
