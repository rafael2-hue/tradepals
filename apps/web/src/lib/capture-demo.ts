import type { CaptureResult } from "@/lib/capture";
import type { CertCircuitInput } from "@/lib/certificates-types";

/**
 * The live demo's Capture (WEB-325 demo, /demo/capture): three sample photos of one
 * flat's board and the result of reading them, so a visitor can walk the whole flow
 * — photos → read → check each section → complete — with no account and no AI call.
 *
 * ⚠️ Keep this in step with the pictures in /public/capture. Every value below is
 * on one of them: the board (device types + ratings, RCDs), the circuit chart
 * (descriptions, cable sizes, address) and the handwritten test sheet (Ze, Ipf,
 * bonding, readings, the two C3s). The three flags are real ambiguities in the
 * photos — the smudged Zs on circuit 5, the two trip times on circuit 7 and the
 * bonding size written without units. The demo screen says the result is pre-read.
 */

export const DEMO_CAPTURE_JOB_ID = "demo-j02"; // Marcus Bell (landlord) — 2 Crescent Ct, on site now

export const DEMO_CAPTURE_PHOTOS = [
  { id: "sample-board", name: "Consumer unit, cover off", url: "/capture/sample-board.svg" },
  { id: "sample-chart", name: "Circuit chart on the door", url: "/capture/sample-chart.svg" },
  { id: "sample-sheet", name: "Test sheet", url: "/capture/sample-sheet.svg" },
];

type Row = [
  no: number,
  name: string,
  rating: number,
  live: string,
  cpc: string,
  r1r2: number,
  zs: number,
  trip: number,
  maxZs: number,
  ring?: [number, number, number],
];

const ROWS: Row[] = [
  [1, "Cooker", 32, "6.0", "2.5", 0.21, 0.45, 18, 1.37],
  [2, "Kitchen sockets (ring)", 32, "2.5", "1.5", 0.21, 0.45, 18, 1.37, [0.31, 0.3, 0.51]],
  [3, "Downstairs sockets (ring)", 32, "2.5", "1.5", 0.28, 0.52, 21, 1.37, [0.42, 0.41, 0.69]],
  [4, "Downstairs lights", 6, "1.5", "1.0", 0.94, 1.18, 19, 7.28],
  [5, "Smoke alarms", 6, "1.5", "1.0", 1.12, 1.36, 22, 7.28],
  [6, "Shower", 40, "10", "4.0", 0.18, 0.42, 24, 1.09],
  [7, "Upstairs sockets (ring)", 32, "2.5", "1.5", 0.32, 0.56, 22, 1.37, [0.48, 0.47, 0.79]],
  [8, "Upstairs lights", 6, "1.5", "1.0", 1.08, 1.32, 23, 7.28],
  [9, "Immersion heater", 16, "2.5", "1.5", 0.36, 0.6, 24, 2.73],
];

/** Points served per circuit, as the demo notes give them (circuit number → points). */
const DEMO_POINTS: Record<number, number> = { 1: 1, 2: 8, 3: 9, 4: 7, 5: 3, 6: 1, 7: 11, 8: 8, 9: 1 };

/** The demo's notes: shorthand the way an electrician writes them on site. */
export const DEMO_CAPTURE_NOTES = `Flat 2, 2 Crescent Ct
1 cooker x1
2 kitchen sockets x8
3 downstairs sockets x9
4 down lights x7
5 smokes x3
6 shower x1
7 upstairs sockets x11
8 up lights x8
9 immersion x1
Bathroom light pull cord broken
Cracked socket front in lounge (replaced)
No heat detector in kitchen`;

function circuit([no, name, rating, live, cpc, r1r2, zs, trip, maxZs, ring]: Row): CertCircuitInput {
  return {
    circuitNumber: no,
    circuitDesignation: name,
    pointsServed: DEMO_POINTS[no],
    typeOfWiring: "",
    referenceMethod: "",
    overcurrentDevice: "BS EN 60898",
    ocpdType: "B",
    overcurrentRating: rating,
    breakingCapacity: 6,
    rcdPresent: true,
    rcdRating: 30,
    maxZsPermitted: maxZs,
    conductorSizeLive: live,
    conductorSizeCpc: cpc,
    ringLine: ring?.[0],
    ringNeutral: ring?.[1],
    ringCpc: ring?.[2],
    continuityR1R2: r1r2,
    testVoltage: 500,
    insulationResistanceLN: 999,
    insulationResistanceLPE: 999,
    polarity: true,
    zs,
    rcdTripTime: trip,
    rcdButton: "",
    afddButton: "",
    observations: "",
  };
}

/** The pre-read result for the three sample photos. `today` = YYYY-MM-DD. */
export function demoCaptureResult(today: string): CaptureResult {
  return {
    fields: {
      installation_address: "Flat 2, 2 Crescent Ct, Salford M5",
      installation_description: "Flat 2. Dual RCD consumer unit, 100A main switch, 9 circuits.",
      date_of_inspection: today,
      earthing_type: "TN-C-S",
      supply_type: "AC, 1-phase, 2-wire",
      nominal_voltage: "230",
      nominal_frequency: "50",
      external_loop_impedance: "0.24",
      prospective_fault_current: "0.96",
      earthing_conductor_csa: "Copper, 16 mm²",
      main_bonding_csa: "Copper, 10 mm²",
      overall_condition: "satisfactory",
      observations: [
        {
          code: "C3",
          description: "No RCD test notice at the consumer unit.",
          location: "Consumer unit",
          recommendation: "Fit an RCD test notice.",
        },
        {
          code: "C3",
          description: "Consumer unit enclosure is plastic, under the stairs.",
          location: "Under the stairs",
          recommendation: "Consider a non-combustible enclosure when the board is next changed.",
        },
        {
          code: "C2",
          description: "Bathroom light pull-cord switch broken, internal parts exposed.",
          location: "Bathroom",
          recommendation: "Replace the pull-cord switch.",
          suggested: true,
        },
        {
          code: "C2",
          description: "Cracked socket-outlet front.",
          location: "Lounge",
          recommendation: "",
          rectified: true,
          suggested: true,
        },
        {
          code: "",
          description: "No heat detector in the kitchen.",
          location: "Kitchen",
          recommendation: "Fit a heat detector (BS 5839-6).",
        },
      ],
      circuits: ROWS.map(circuit),
    },
    checks: [
      { kind: "cell", row: 4, column: "zs", reason: "Last digit smudged: 1.36 or 1.38." },
      { kind: "cell", row: 6, column: "rcdTripTime", reason: "Two readings written: 22 and 27 ms." },
      { kind: "field", field: "main_bonding_csa", reason: "Written as '10'. Assumed 10 mm² copper." },
    ],
  };
}
