/** Built-in test/form library for the Tests tool (WEB-83). Client-safe. */

export type TestType = {
  id: string;
  name: string;
  desc: string;
  columns: string[];
};

export const TEST_TYPES: TestType[] = [
  {
    id: "fire_exit",
    name: "Fire Exit Test",
    desc: "Check fire exits are clear, operational and signed.",
    columns: ["Location", "Operational", "Signage clear", "Emergency lighting", "Notes"],
  },
  {
    id: "emergency_lighting",
    name: "Emergency Lighting",
    desc: "Duration + function test of emergency luminaires.",
    columns: ["Location / circuit", "Luminaire type", "Duration test", "Result", "Notes"],
  },
  {
    id: "pat",
    name: "PAT Test",
    desc: "Portable appliance testing — visual + electrical.",
    columns: ["Appliance", "Location", "Asset ID", "Visual", "Earth continuity", "Insulation", "Result"],
  },
  {
    id: "smoke_alarm",
    name: "Smoke / Heat Alarm",
    desc: "Test smoke and heat detectors.",
    columns: ["Location", "Type", "Tested", "Result", "Notes"],
  },
  {
    id: "rcd",
    name: "RCD Test",
    desc: "Residual current device trip-time test.",
    columns: ["Location / board", "RCD rating", "½×IΔn", "1×IΔn", "5×IΔn", "Test button", "Result"],
  },
  {
    id: "custom",
    name: "Custom checklist",
    desc: "A blank table you define yourself.",
    columns: ["Item", "Location", "Result", "Notes"],
  },
];

export function getTestType(id: string): TestType | undefined {
  return TEST_TYPES.find((t) => t.id === id);
}
