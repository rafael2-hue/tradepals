import type { AuthCtx } from "@/lib/access";
import type { JobRow, StaffLite } from "@/lib/jobs-types";
import type { Customer } from "@/lib/customers-types";

/**
 * Seeded fixtures for the public live demo (WEB-325). The /demo route tree
 * renders the REAL app shell + tables with this data instead of Supabase, so
 * visitors click around the actual product with no auth and no backend reads.
 * Firm: "Hartley & Sons Electrical", Manchester. Keep names/values in step with
 * the approved mockups in docs/site-mockup/one-pager/.
 */

export const DEMO_CTX: AuthCtx = {
  userId: "demo-owner",
  email: "office@hartleyandsons.co.uk",
  businessName: "Hartley & Sons",
  contactName: "Danny Hartley",
  logoUrl: null,
  avatarUrl: "/team/danny-hartley.jpg",
  role: "owner",
  permissions: null,
  tier: "pro",
};

export const DEMO_STAFF: StaffLite[] = [
  { id: "demo-owner", name: "Danny Hartley", isSelf: true, avatarUrl: "/team/danny-hartley.jpg" },
  { id: "demo-staff-2", name: "Sam Hartley", isSelf: false, avatarUrl: "/team/sam-hartley.jpg" },
  { id: "demo-staff-3", name: "Joe Hartley", isSelf: false, avatarUrl: "/team/joe-hartley.jpg" },
  { id: "demo-staff-4", name: "Priya Patel", isSelf: false, avatarUrl: "/team/priya-patel.jpg" },
];

/** ISO timestamp offset from now by whole days, at a fixed local time. */
function at(daysFromToday: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

type Seed = {
  id: string;
  jobSummary: string;
  customer: string;
  address: string;
  status: JobRow["status"];
  value: number;
  assigned: string | null; // staff id
  scheduledAt: string | null;
  estimatedDuration?: number;
  createdDaysAgo?: number;
  source?: string;
  labels?: string[];
  favourite?: boolean;
};

const STAFF_NAME: Record<string, string> = Object.fromEntries(
  DEMO_STAFF.map((s) => [s.id, s.name]),
);
const STAFF_AVATAR: Record<string, string | null> = Object.fromEntries(
  DEMO_STAFF.map((s) => [s.id, s.avatarUrl ?? null]),
);

const SEEDS: Seed[] = [
  { id: "demo-j01", jobSummary: "Full rewire, 3-bed semi", customer: "Sarah Whitfield", address: "14 Alder Rd, Sale M33", status: "in_progress", value: 6850, assigned: "demo-staff-2", scheduledAt: at(0, 8), estimatedDuration: 480, createdDaysAgo: 21, source: "Referral", labels: ["Domestic"], favourite: true },
  { id: "demo-j02", jobSummary: "EICR for a 6-flat HMO", customer: "Marcus Bell (landlord)", address: "2 Crescent Ct, Salford M5", status: "on_site", value: 780, assigned: "demo-staff-4", scheduledAt: at(0, 9, 30), estimatedDuration: 180, createdDaysAgo: 9, source: "Phone", labels: ["Landlord"] },
  { id: "demo-j03", jobSummary: "Consumer unit upgrade", customer: "David Okafor", address: "31 Heaton Ln, Stockport SK4", status: "scheduled", value: 620, assigned: "demo-owner", scheduledAt: at(1, 8), estimatedDuration: 120, createdDaysAgo: 6, source: "Website", labels: ["Domestic"] },
  { id: "demo-j04", jobSummary: "EV charger install", customer: "Rachel Nowak", address: "5 Birch Grove, Didsbury M20", status: "scheduled", value: 1140, assigned: "demo-staff-2", scheduledAt: at(2, 13), estimatedDuration: 240, createdDaysAgo: 5, source: "Website", labels: ["Domestic", "EV"] },
  { id: "demo-j05", jobSummary: "Emergency lighting periodic", customer: "Crownpoint Dental", address: "18 Market St, Altrincham WA14", status: "quoted", value: 460, assigned: "demo-staff-3", scheduledAt: null, estimatedDuration: 120, createdDaysAgo: 4, source: "Referral", labels: ["Commercial"] },
  { id: "demo-j06", jobSummary: "Kitchen ring final + downlights", customer: "Tom & Gemma Reid", address: "77 Kings Rd, Chorlton M21", status: "awaiting_parts", value: 1390, assigned: "demo-staff-3", scheduledAt: at(3, 9), estimatedDuration: 420, createdDaysAgo: 12, source: "Website", labels: ["Domestic"] },
  { id: "demo-j07", jobSummary: "PAT testing at a café", customer: "Fig & Sparrow Ltd", address: "20 Oldham St, Manchester M1", status: "new", value: 240, assigned: null, scheduledAt: null, estimatedDuration: 120, createdDaysAgo: 1, source: "Website", labels: ["Commercial"] },
  { id: "demo-j08", jobSummary: "Fault find, tripping RCD", customer: "Alan Pearce", address: "9 Lime Ave, Urmston M41", status: "on_the_way", value: 180, assigned: "demo-staff-4", scheduledAt: at(0, 14), estimatedDuration: 90, createdDaysAgo: 2, source: "Phone", labels: ["Domestic"] },
  { id: "demo-j09", jobSummary: "Garden office supply", customer: "Nadia Hussain", address: "42 Park View, Prestwich M25", status: "completed", value: 2300, assigned: "demo-staff-2", scheduledAt: at(-2, 8, 30), estimatedDuration: 300, createdDaysAgo: 15, source: "Referral", labels: ["Domestic"], favourite: true },
  { id: "demo-j10", jobSummary: "Landlord cert + smoke alarms", customer: "Marcus Bell (landlord)", address: "8 Crescent Ct, Salford M5", status: "invoiced", value: 350, assigned: "demo-owner", scheduledAt: at(-2, 14), estimatedDuration: 120, createdDaysAgo: 10, source: "Phone", labels: ["Landlord"] },
  { id: "demo-j11", jobSummary: "Shop refit first fix", customer: "Northern Soles", address: "3 Tib St, Manchester M4", status: "paid", value: 8400, assigned: "demo-owner", scheduledAt: at(-23, 8), estimatedDuration: 480, createdDaysAgo: 40, source: "Referral", labels: ["Commercial"] },
  { id: "demo-j12", jobSummary: "Hot tub circuit + RCD", customer: "Craig Dunmore", address: "16 Moor Ln, Bramhall SK7", status: "paid", value: 690, assigned: "demo-staff-3", scheduledAt: at(-31, 9), estimatedDuration: 240, createdDaysAgo: 45, source: "Website", labels: ["Domestic"] },
  { id: "demo-j13", jobSummary: "Loft conversion 2nd fix", customer: "Priya & Dev Sharma", address: "11 Ash Grove, Cheadle SK8", status: "scheduled", value: 1850, assigned: "demo-staff-4", scheduledAt: at(5, 8), estimatedDuration: 480, createdDaysAgo: 8, source: "Referral", labels: ["Domestic"] },
  { id: "demo-j14", jobSummary: "Data cabling for a studio", customer: "Mint Studio", address: "61 Dale St, Manchester M1", status: "quoted", value: 1260, assigned: "demo-staff-2", scheduledAt: null, estimatedDuration: 300, createdDaysAgo: 3, source: "Website", labels: ["Commercial"] },
  { id: "demo-j15", jobSummary: "Outdoor sockets + security lights", customer: "Gareth Lloyd", address: "23 Beech Rd, Worsley M28", status: "new", value: 310, assigned: null, scheduledAt: null, estimatedDuration: 180, createdDaysAgo: 0, source: "Website", labels: ["Domestic"] },
  { id: "demo-j16", jobSummary: "Storage heater replacement", customer: "Maureen Clarke", address: "4 Elm Close, Eccles M30", status: "quoted", value: 520, assigned: "demo-owner", scheduledAt: null, estimatedDuration: 180, createdDaysAgo: 4, source: "Phone", labels: ["Domestic"] },
  { id: "demo-j17", jobSummary: "Bathroom fan + shaver point", customer: "Elaine Foster", address: "2 Rose Ln, Timperley WA15", status: "completed", value: 260, assigned: "demo-staff-3", scheduledAt: at(-3, 9), estimatedDuration: 150, createdDaysAgo: 7, source: "Referral", labels: ["Domestic"] },
  { id: "demo-j18", jobSummary: "Annual EICR, nursery", customer: "Little Acorns Nursery", address: "12 School Ln, Sale M33", status: "scheduled", value: 540, assigned: "demo-staff-4", scheduledAt: at(6, 9), estimatedDuration: 240, createdDaysAgo: 5, source: "Phone", labels: ["Commercial"] },
  { id: "demo-j19", jobSummary: "Smart thermostat + wiring", customer: "James Cole", address: "88 Victoria Rd, Stretford M32", status: "invoiced", value: 290, assigned: "demo-staff-2", scheduledAt: at(-5, 10), estimatedDuration: 120, createdDaysAgo: 9, source: "Website", labels: ["Domestic"] },
];

/** Jobs with schedule times computed relative to "today" at request time. */
export function demoJobs(): JobRow[] {
  return SEEDS.map((s) => ({
    id: s.id,
    jobSummary: s.jobSummary,
    customer: s.customer,
    address: s.address,
    status: s.status,
    paid: s.status === "paid",
    value: s.value,
    assignedTo: s.assigned,
    assignedName: s.assigned ? STAFF_NAME[s.assigned] : "",
    assignedAvatar: s.assigned ? STAFF_AVATAR[s.assigned] ?? null : null,
    source: s.source ?? "Website",
    createdAt: at(-(s.createdDaysAgo ?? 7), 10),
    scheduledAt: s.scheduledAt,
    estimatedDuration: s.estimatedDuration ?? 60,
    priority: null,
    targetDate: null,
    labels: s.labels ?? [],
    favourite: s.favourite ?? false,
  }));
}

export const DEMO_CUSTOMERS: Customer[] = [
  { key: "c:demo-1", contactId: "demo-c1", name: "Marcus Bell", email: "marcus@bellproperties.co.uk", phone: "07700 900123", address: "Bell Properties, 12 units, Salford", notes: null, jobCount: 9, lifetimeValue: 4320, lastActivity: at(0, 9), favourite: true, tags: ["Landlord"] },
  { key: "c:demo-2", contactId: "demo-c2", name: "Sarah Whitfield", email: "s.whitfield@gmail.com", phone: "07700 900342", address: "14 Alder Rd, Sale M33", notes: null, jobCount: 2, lifetimeValue: 7150, lastActivity: at(0, 8), tags: ["Domestic"] },
  { key: "c:demo-3", contactId: "demo-c3", name: "Fig & Sparrow Ltd", email: "hello@figandsparrow.co.uk", phone: "0161 832 0021", address: "20 Oldham St, Manchester M1", notes: null, jobCount: 3, lifetimeValue: 1860, lastActivity: at(-2, 15), tags: ["Commercial"] },
  { key: "c:demo-4", contactId: "demo-c4", name: "Crownpoint Dental", email: "practice@crownpoint.uk", phone: "0161 928 4410", address: "18 Market St, Altrincham WA14", notes: null, jobCount: 4, lifetimeValue: 2940, lastActivity: at(-3, 11), tags: ["Commercial"] },
  { key: "c:demo-5", contactId: "demo-c5", name: "Tom & Gemma Reid", email: "tomreid81@outlook.com", phone: "07700 900518", address: "77 Kings Rd, Chorlton M21", notes: null, jobCount: 1, lifetimeValue: 1390, lastActivity: at(-4, 17), tags: ["Domestic"] },
  { key: "c:demo-6", contactId: "demo-c6", name: "Northern Soles", email: "accounts@northernsoles.uk", phone: "0161 228 7742", address: "3 Tib St, Manchester M4", notes: null, jobCount: 2, lifetimeValue: 9150, lastActivity: at(-7, 12), favourite: true, tags: ["Commercial"] },
  { key: "c:demo-7", contactId: "demo-c7", name: "Nadia Hussain", email: "nadia.h@icloud.com", phone: "07700 900774", address: "42 Park View, Prestwich M25", notes: null, jobCount: 1, lifetimeValue: 2300, lastActivity: at(-8, 10), tags: ["Domestic"] },
  { key: "c:demo-8", contactId: "demo-c8", name: "Alan Pearce", email: "apearce@btinternet.com", phone: "0161 748 3356", address: "9 Lime Ave, Urmston M41", notes: null, jobCount: 5, lifetimeValue: 1240, lastActivity: at(-14, 16), tags: ["Domestic"] },
];
