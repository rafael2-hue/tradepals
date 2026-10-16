/**
 * The parts catalogue electricians tap through when they order for collection (founder,
 * 16 Oct 2026: "I'd rather just click a few buttons and find it"). Laid out the way a
 * wholesaler's counter thinks: category → part → size, rating, finish → quantity, so
 * each line comes out the way the counter would write it ("32A Type B RCBO, 30mA Type A,
 * Hager"). It's our own starter list of what electricians order most, with no
 * wholesaler's codes or prices; a branch's own catalogue (its product data, once it's
 * shared) can take its place later.
 */

export type PartOption = {
  key: string;
  label: string;
  values: string[];
  /** Picked to start with. An option without one has to be chosen. */
  default?: string;
  /** The value that leaves the option out of the line ("Any make"). */
  omit?: string;
  /** Lower-case the value inside the line ("White" → "white"; "IP65" stays). */
  lower?: boolean;
};

export type Part = {
  id: string;
  name: string;
  /** Small print under the name: a type code, a pack size. */
  hint?: string;
  options?: PartOption[];
  /** The order line, filled from the choices: "{size} twin and earth cable, {length}". */
  line?: string;
  /** Starting quantity (1). */
  qty?: number;
  /** Other words people search with. */
  words?: string;
};

export type PartGroup = { name: string; parts: Part[] };

export type PartCategory = {
  id: "cable" | "protection" | "accessories" | "lighting" | "containment" | "fixings" | "fire" | "heating" | "outdoor" | "tools";
  name: string;
  groups: PartGroup[];
};

const FINISH: PartOption = {
  key: "finish",
  label: "Finish",
  values: ["White", "Brushed steel", "Polished chrome", "Black nickel", "Matt black", "Antique brass"],
  default: "White",
  lower: true,
};
const ACC_MAKE: PartOption = {
  key: "make",
  label: "Make",
  values: ["Any make", "MK", "BG", "Crabtree", "Click", "Schneider", "Hager", "Varilight"],
  default: "Any make",
  omit: "Any make",
};
const BOARD_MAKE: PartOption = {
  key: "make",
  label: "Make",
  values: ["Any make", "Hager", "Schneider", "Wylex", "BG", "Contactum", "Crabtree", "MK", "Fusebox"],
  default: "Any make",
  omit: "Any make",
};
const DRUM: PartOption = { key: "length", label: "Length", values: ["100m drum", "50m drum", "Per metre"], default: "100m drum", lower: true };
const GANG_1_2: PartOption = { key: "gang", label: "Size", values: ["1 gang", "2 gang"] };

export const PARTS_CATALOGUE: PartCategory[] = [
  {
    id: "cable",
    name: "Cable & flex",
    groups: [
      {
        name: "Twin and earth",
        parts: [
          {
            id: "te",
            name: "Twin and earth cable",
            hint: "6242Y, grey",
            words: "t&e te 6242y flat lighting ring radial cooker shower",
            options: [{ key: "size", label: "Size", values: ["1.0mm²", "1.5mm²", "2.5mm²", "4mm²", "6mm²", "10mm²", "16mm²"] }, DRUM],
            line: "{size} twin and earth cable (6242Y), {length}",
          },
          {
            id: "3ce",
            name: "Three core and earth cable",
            hint: "6243Y, for 2-way lighting",
            words: "3 core and earth 6243y two way strappers",
            options: [{ key: "size", label: "Size", values: ["1.0mm²", "1.5mm²", "2.5mm²"] }, DRUM],
            line: "{size} three core and earth cable (6243Y), {length}",
          },
          {
            id: "earth-cable",
            name: "Earth cable, green/yellow",
            hint: "6491X single core",
            words: "bonding cpc main bonding supplementary 6491x",
            options: [{ key: "size", label: "Size", values: ["1.5mm²", "2.5mm²", "4mm²", "6mm²", "10mm²", "16mm²", "25mm²"] }, DRUM],
            line: "{size} green/yellow earth cable (6491X), {length}",
          },
          {
            id: "tails",
            name: "Meter tails",
            hint: "6181Y, sold by the metre",
            words: "tails 6181y supply consumer unit",
            options: [
              { key: "size", label: "Size", values: ["16mm²", "25mm²", "35mm²"], default: "25mm²" },
              { key: "colour", label: "Colour", values: ["Brown", "Blue", "Grey"], lower: true },
            ],
            line: "{size} meter tail (6181Y), {colour}, per metre",
            qty: 2,
          },
        ],
      },
      {
        name: "Armoured",
        parts: [
          {
            id: "swa",
            name: "SWA armoured cable",
            hint: "Sold by the metre",
            words: "steel wire armoured outdoor garden buried",
            options: [
              { key: "cores", label: "Cores", values: ["2 core", "3 core", "4 core"], default: "3 core" },
              { key: "size", label: "Size", values: ["1.5mm²", "2.5mm²", "4mm²", "6mm²", "10mm²", "16mm²", "25mm²"] },
            ],
            line: "{cores} {size} SWA cable, per metre",
            qty: 10,
          },
          {
            id: "swa-gland",
            name: "SWA gland kit",
            hint: "Gland, shroud, locknut and earth tag",
            words: "cable gland bw cw banjo",
            options: [
              { key: "size", label: "Size", values: ["20S", "20", "25", "32"] },
              { key: "type", label: "Type", values: ["CW outdoor", "BW indoor"], default: "CW outdoor" },
            ],
            line: "{size} SWA gland kit, {type}",
          },
        ],
      },
      {
        name: "Flex",
        parts: [
          {
            id: "flex",
            name: "Flex",
            hint: "3183Y / 2183Y",
            words: "flexible cable pendant appliance 3183y 2183y round",
            options: [
              { key: "cores", label: "Cores", values: ["3 core", "2 core"], default: "3 core" },
              { key: "size", label: "Size", values: ["0.75mm²", "1.0mm²", "1.5mm²", "2.5mm²"] },
              { key: "colour", label: "Colour", values: ["White", "Black"], default: "White", lower: true },
              { key: "length", label: "Length", values: ["Per metre", "50m drum", "100m drum"], default: "Per metre", lower: true },
            ],
            line: "{cores} {size} flex, {colour}, {length}",
            qty: 5,
          },
          {
            id: "flex-heat",
            name: "Heat-resistant flex",
            hint: "3093Y, for immersion heaters",
            words: "butyl immersion heater 3093y high temperature",
            options: [{ key: "size", label: "Size", values: ["1.5mm²", "2.5mm²"], default: "1.5mm²" }],
            line: "3 core {size} heat-resistant flex (3093Y), per metre",
            qty: 2,
          },
          {
            id: "flex-arctic",
            name: "Arctic flex",
            hint: "Blue, for outdoors",
            words: "arctic blue outdoor extension site",
            options: [{ key: "size", label: "Size", values: ["1.5mm²", "2.5mm²"], default: "1.5mm²" }],
            line: "3 core {size} arctic flex, per metre",
            qty: 10,
          },
        ],
      },
      {
        name: "Fire, alarm and data",
        parts: [
          {
            id: "fp",
            name: "Fire-rated cable",
            hint: "FP200 type",
            words: "fp200 fire alarm emergency lighting",
            options: [
              { key: "cores", label: "Cores", values: ["2 core", "3 core", "4 core"], default: "2 core" },
              { key: "size", label: "Size", values: ["1.0mm²", "1.5mm²", "2.5mm²"], default: "1.5mm²" },
              { key: "colour", label: "Colour", values: ["Red", "White"], default: "Red", lower: true },
              { key: "length", label: "Length", values: ["100m drum", "50m drum"], default: "100m drum", lower: true },
            ],
            line: "{cores} {size} fire-rated cable, {colour}, {length}",
          },
          {
            id: "alarm-cable",
            name: "Alarm cable",
            hint: "100m box",
            words: "security intruder",
            options: [{ key: "cores", label: "Cores", values: ["4 core", "6 core", "8 core"], default: "6 core" }],
            line: "{cores} alarm cable, 100m box",
          },
          {
            id: "data-cable",
            name: "Data cable",
            hint: "305m box",
            words: "cat6 cat6a network ethernet lan utp",
            options: [
              { key: "type", label: "Type", values: ["Cat6", "Cat6a"], default: "Cat6" },
              { key: "colour", label: "Colour", values: ["Grey", "Blue", "White"], default: "Grey", lower: true },
            ],
            line: "{type} data cable, {colour}, 305m box",
          },
          {
            id: "coax",
            name: "Coaxial cable",
            hint: "CT100 type, for TV and satellite",
            words: "coax tv aerial satellite ct100 rg6",
            options: [{ key: "colour", label: "Colour", values: ["Black", "White", "Brown"], default: "Black", lower: true }],
            line: "Coaxial cable (CT100 type), {colour}, 100m drum",
          },
        ],
      },
    ],
  },
  {
    id: "protection",
    name: "Consumer units & breakers",
    groups: [
      {
        name: "Consumer units",
        parts: [
          {
            id: "cu",
            name: "Consumer unit",
            hint: "Metal, 18th Edition",
            words: "fuse board fuseboard distribution board cu dual rcd high integrity",
            options: [
              { key: "type", label: "Type", values: ["Dual RCD", "Main switch only", "High integrity"] },
              { key: "ways", label: "Usable ways", values: ["4 way", "6 way", "8 way", "10 way", "12 way", "14 way", "16 way", "18 way", "20 way"] },
              BOARD_MAKE,
            ],
            line: "{type} consumer unit, {ways}, {make}",
          },
          {
            id: "cu-garage",
            name: "Garage consumer unit",
            hint: "For outbuildings",
            words: "garage unit outbuilding shed kit",
            options: [{ key: "fitted", label: "Fitted with", values: ["RCD and 2 MCBs", "Empty"], default: "RCD and 2 MCBs", lower: true }, BOARD_MAKE],
            line: "Garage consumer unit, {fitted}, {make}",
          },
        ],
      },
      {
        name: "Breakers",
        parts: [
          {
            id: "mcb",
            name: "MCB",
            hint: "Circuit breaker",
            words: "miniature circuit breaker trip b curve c curve",
            options: [
              { key: "rating", label: "Rating", values: ["6A", "10A", "16A", "20A", "32A", "40A", "50A", "63A"] },
              { key: "curve", label: "Curve", values: ["Type B", "Type C"], default: "Type B" },
              BOARD_MAKE,
            ],
            line: "{rating} {curve} MCB, {make}",
          },
          {
            id: "rcbo",
            name: "RCBO",
            hint: "30mA, single module",
            words: "residual current breaker overcurrent",
            options: [
              { key: "rating", label: "Rating", values: ["6A", "10A", "16A", "20A", "32A", "40A", "50A"] },
              { key: "curve", label: "Curve", values: ["Type B", "Type C"], default: "Type B" },
              { key: "rcd", label: "RCD type", values: ["Type A", "Type AC"], default: "Type A" },
              BOARD_MAKE,
            ],
            line: "{rating} {curve} RCBO, 30mA {rcd}, {make}",
          },
          {
            id: "rcd",
            name: "RCD",
            words: "residual current device trip 30ma 100ma",
            options: [
              { key: "rating", label: "Rating", values: ["40A", "63A", "80A", "100A"] },
              { key: "trip", label: "Trip", values: ["30mA", "100mA", "300mA"], default: "30mA" },
              { key: "rcd", label: "Type", values: ["Type A", "Type AC"], default: "Type A" },
              { key: "poles", label: "Poles", values: ["2 pole", "4 pole"], default: "2 pole" },
              BOARD_MAKE,
            ],
            line: "{rating} {poles} RCD, {trip} {rcd}, {make}",
          },
          {
            id: "afdd",
            name: "AFDD",
            hint: "Arc fault detection, with RCBO",
            words: "arc fault detection device",
            options: [{ key: "rating", label: "Rating", values: ["6A", "10A", "16A", "20A", "32A", "40A"] }, BOARD_MAKE],
            line: "{rating} AFDD with RCBO, {make}",
          },
          {
            id: "spd",
            name: "Surge protection",
            hint: "SPD, for the consumer unit",
            words: "spd surge protection device lightning",
            options: [{ key: "type", label: "Type", values: ["Type 2", "Type 1+2"], default: "Type 2" }, BOARD_MAKE],
            line: "{type} surge protection device, {make}",
          },
          {
            id: "blanks",
            name: "Blanking plates",
            hint: "For spare ways",
            words: "blanks blank spare way",
            options: [BOARD_MAKE],
            line: "Consumer unit blanking plates, {make}",
          },
        ],
      },
      {
        name: "Isolation and fuses",
        parts: [
          {
            id: "switch-disconnector",
            name: "Switch disconnector",
            hint: "Main isolator",
            words: "isolator main switch double pole",
            options: [
              { key: "rating", label: "Rating", values: ["63A", "80A", "100A", "125A"], default: "100A" },
              { key: "poles", label: "Poles", values: ["2 pole", "4 pole"], default: "2 pole" },
            ],
            line: "{rating} {poles} switch disconnector",
          },
          {
            id: "henley",
            name: "Henley block",
            hint: "100A",
            words: "service connector block tails split",
            options: [
              { key: "ways", label: "Ways", values: ["2 way", "3 way", "5 way"], default: "2 way" },
              { key: "colour", label: "Colour", values: ["Grey", "Brown", "Blue"], default: "Grey", lower: true },
            ],
            line: "100A Henley block, {ways}, {colour}",
          },
          {
            id: "plug-fuse",
            name: "Plug fuses",
            hint: "BS 1362, pack of 10",
            words: "fuse plug top cartridge",
            options: [{ key: "rating", label: "Rating", values: ["3A", "5A", "13A"] }],
            line: "{rating} plug fuses (BS 1362), pack of 10",
          },
        ],
      },
      {
        name: "Earthing and bonding",
        parts: [
          {
            id: "bs951",
            name: "Earth clamp",
            hint: "BS 951, with label",
            words: "bs951 bonding pipe water gas",
            options: [{ key: "size", label: "Pipe size", values: ["12–32mm", "32–50mm"], default: "12–32mm" }],
            line: "BS 951 earth clamp, {size} pipe, with label",
          },
          {
            id: "earth-rod",
            name: "Earth rod",
            hint: "Copper-bonded",
            words: "tt electrode spike",
            options: [{ key: "length", label: "Length", values: ["1.2m", "1.5m", "2.4m"], default: "1.2m" }],
            line: "Copper-bonded earth rod, {length}",
          },
          { id: "rod-clamp", name: "Earth rod clamp", hint: "For 16mm rods", words: "tt", line: "Earth rod clamp, 16mm" },
          { id: "rod-pit", name: "Earth rod inspection pit", words: "tt cover", line: "Earth rod inspection pit" },
          {
            id: "earth-bar",
            name: "Earth bar",
            hint: "Main earthing terminal",
            words: "earth block met",
            options: [{ key: "ways", label: "Ways", values: ["4 way", "6 way", "8 way", "10 way"], default: "6 way" }],
            line: "Earth bar (main earthing terminal), {ways}",
          },
        ],
      },
    ],
  },
  {
    id: "accessories",
    name: "Sockets & switches",
    groups: [
      {
        name: "Sockets",
        parts: [
          {
            id: "socket-double",
            name: "Double socket",
            hint: "13A switched",
            words: "twin socket outlet plug 2 gang",
            options: [FINISH, ACC_MAKE],
            line: "13A double switched socket, {finish}, {make}",
          },
          {
            id: "socket-single",
            name: "Single socket",
            hint: "13A switched",
            words: "socket outlet 1 gang",
            options: [FINISH, ACC_MAKE],
            line: "13A single switched socket, {finish}, {make}",
          },
          {
            id: "socket-usb",
            name: "Double socket with USB",
            hint: "13A switched",
            words: "usb charger type c usb-c",
            options: [{ key: "usb", label: "USB", values: ["USB-A and USB-C", "2 × USB-A"], default: "USB-A and USB-C" }, FINISH, ACC_MAKE],
            line: "13A double switched socket with {usb}, {finish}, {make}",
          },
          {
            id: "socket-outdoor",
            name: "Outdoor socket",
            hint: "IP66, switched",
            words: "outside garden weatherproof",
            options: [{ key: "size", label: "Size", values: ["Single", "Double"], default: "Double", lower: true }],
            line: "IP66 outdoor switched socket, {size}",
          },
          {
            id: "shaver",
            name: "Shaver socket",
            hint: "Dual voltage",
            words: "bathroom 115v",
            options: [FINISH],
            line: "Dual voltage shaver socket, {finish}",
          },
        ],
      },
      {
        name: "Switches",
        parts: [
          {
            id: "switch",
            name: "Light switch",
            hint: "10A, 2 way",
            words: "plate rocker 1 way 2 way",
            options: [{ key: "gang", label: "Gangs", values: ["1 gang", "2 gang", "3 gang", "4 gang"] }, FINISH, ACC_MAKE],
            line: "{gang} 2 way light switch, {finish}, {make}",
          },
          {
            id: "switch-intermediate",
            name: "Intermediate switch",
            hint: "For a third switch position",
            words: "landing stairs",
            options: [FINISH, ACC_MAKE],
            line: "1 gang intermediate switch, {finish}, {make}",
          },
          {
            id: "dimmer",
            name: "Dimmer switch",
            hint: "LED compatible",
            words: "led trailing edge",
            options: [{ key: "gang", label: "Gangs", values: ["1 gang", "2 gang"], default: "1 gang" }, FINISH, ACC_MAKE],
            line: "{gang} LED dimmer switch, {finish}, {make}",
          },
          {
            id: "fcu",
            name: "Fused spur",
            hint: "13A fused connection unit",
            words: "fcu fused connection unit switched unswitched",
            options: [
              { key: "type", label: "Type", values: ["Switched", "Unswitched", "Switched with neon", "With flex outlet"], default: "Switched", lower: true },
              FINISH,
              ACC_MAKE,
            ],
            line: "13A fused spur, {type}, {finish}, {make}",
          },
          {
            id: "cooker-switch",
            name: "Cooker switch",
            hint: "45A double pole",
            words: "cooker control unit oven hob",
            options: [{ key: "type", label: "Type", values: ["Switch only", "With socket"], default: "Switch only", lower: true }, FINISH, ACC_MAKE],
            line: "45A cooker switch, {type}, {finish}, {make}",
          },
          {
            id: "pullcord-shower",
            name: "Shower pull cord switch",
            hint: "Double pole, with neon",
            words: "shower ceiling switch",
            options: [{ key: "rating", label: "Rating", values: ["45A", "50A"], default: "45A" }],
            line: "{rating} double pole pull cord switch, with neon",
          },
          { id: "pullcord", name: "Pull cord switch", hint: "6A, for bathroom lights", words: "bathroom ceiling", line: "6A pull cord light switch, white" },
          {
            id: "fan-isolator",
            name: "Fan isolator",
            hint: "3 pole",
            words: "extractor triple pole",
            options: [FINISH, ACC_MAKE],
            line: "3 pole fan isolator switch, {finish}, {make}",
          },
          {
            id: "dp-switch",
            name: "20A double pole switch",
            hint: "With neon",
            words: "dp switch water heater immersion",
            options: [
              { key: "marked", label: "Marked", values: ["Plain", "Marked Water heater"], default: "Plain", omit: "Plain", lower: true },
              FINISH,
              ACC_MAKE,
            ],
            line: "20A double pole switch with neon, {marked}, {finish}, {make}",
          },
          {
            id: "blank-plate",
            name: "Blank plate",
            words: "cover",
            options: [{ ...GANG_1_2, default: "1 gang" }, FINISH],
            line: "{gang} blank plate, {finish}",
          },
        ],
      },
      {
        name: "TV and data",
        parts: [
          {
            id: "tv-outlet",
            name: "TV outlet",
            words: "aerial coax satellite point",
            options: [{ key: "type", label: "Type", values: ["Single coax", "Twin coax", "Satellite (F-type)"], default: "Single coax" }, FINISH],
            line: "{type} TV outlet, {finish}",
          },
          {
            id: "data-outlet",
            name: "Data outlet",
            hint: "Cat6, RJ45",
            words: "network ethernet socket point",
            options: [{ key: "ports", label: "Ports", values: ["Single", "Double"], default: "Single", lower: true }, FINISH],
            line: "Cat6 RJ45 data outlet, {ports}, {finish}",
          },
        ],
      },
      {
        name: "Back boxes",
        parts: [
          {
            id: "box-metal",
            name: "Metal back box",
            hint: "Flush",
            words: "galvanised knockout",
            options: [GANG_1_2, { key: "depth", label: "Depth", values: ["25mm", "35mm", "47mm"], default: "35mm" }],
            line: "{gang} metal flush back box, {depth}",
          },
          {
            id: "box-dry",
            name: "Dry lining box",
            hint: "For plasterboard",
            words: "stud wall",
            options: [GANG_1_2, { key: "depth", label: "Depth", values: ["35mm", "47mm"], default: "35mm" }],
            line: "{gang} dry lining box, {depth}",
          },
          {
            id: "box-surface",
            name: "Surface pattress box",
            hint: "White plastic",
            words: "pattress",
            options: [GANG_1_2, { key: "depth", label: "Depth", values: ["16mm", "25mm", "30mm", "46mm"], default: "30mm" }],
            line: "{gang} surface pattress box, {depth}",
          },
        ],
      },
    ],
  },
  {
    id: "lighting",
    name: "Lighting",
    groups: [
      {
        name: "Downlights and lamps",
        parts: [
          {
            id: "downlight",
            name: "Fire-rated LED downlight",
            hint: "Dimmable, IP65",
            words: "spotlight recessed bathroom",
            options: [
              { key: "colour", label: "Colour", values: ["Warm white 3000K", "Cool white 4000K", "Colour switchable"], default: "Warm white 3000K", lower: true },
              { key: "bezel", label: "Bezel", values: ["White", "Brushed chrome", "Polished chrome", "Black"], default: "White", lower: true },
            ],
            line: "Fire-rated LED downlight, IP65, dimmable, {colour}, {bezel} bezel",
          },
          {
            id: "gu10",
            name: "GU10 LED lamp",
            words: "bulb spot",
            options: [
              { key: "colour", label: "Colour", values: ["Warm white", "Cool white"], default: "Warm white", lower: true },
              { key: "dim", label: "Dimmable", values: ["Non-dimmable", "Dimmable"], default: "Non-dimmable", lower: true },
            ],
            line: "GU10 LED lamp, {colour}, {dim}",
          },
          {
            id: "lamp",
            name: "LED lamp",
            hint: "Standard bulb",
            words: "bulb b22 e27 e14 bayonet screw gls",
            options: [
              { key: "cap", label: "Cap", values: ["B22 bayonet", "E27 screw", "E14 small screw"] },
              { key: "colour", label: "Colour", values: ["Warm white", "Cool white"], default: "Warm white", lower: true },
            ],
            line: "LED lamp, {cap}, {colour}",
          },
          {
            id: "pendant",
            name: "Pendant set",
            hint: "Rose, flex and lampholder",
            words: "ceiling rose lampholder light fitting",
            options: [{ key: "colour", label: "Colour", values: ["White", "Black"], default: "White", lower: true }],
            line: "Pendant set (ceiling rose, flex and lampholder), {colour}",
          },
          {
            id: "batten-holder",
            name: "Batten lampholder",
            words: "loft",
            options: [{ key: "type", label: "Type", values: ["Straight", "Angled"], default: "Straight", lower: true }],
            line: "Batten lampholder, {type}, white",
          },
        ],
      },
      {
        name: "Battens, panels and bulkheads",
        parts: [
          {
            id: "batten",
            name: "LED batten",
            hint: "Non-corrosive",
            words: "fluorescent replacement garage tube t8 strip",
            options: [
              { key: "length", label: "Length", values: ["4ft", "5ft", "6ft"] },
              { key: "tubes", label: "Tubes", values: ["Single", "Twin"], default: "Single", lower: true },
              { key: "ip", label: "Rating", values: ["IP65", "IP20"], default: "IP65" },
            ],
            line: "{length} LED batten, {tubes}, {ip}",
          },
          {
            id: "panel",
            name: "LED panel",
            hint: "600 × 600, for grid ceilings",
            words: "600x600 ceiling tile office",
            options: [{ key: "colour", label: "Colour", values: ["Cool white 4000K", "Daylight 6500K"], default: "Cool white 4000K", lower: true }],
            line: "600 × 600 LED panel, {colour}",
          },
          {
            id: "bulkhead",
            name: "LED bulkhead",
            hint: "IP65",
            words: "outside porch round oval",
            options: [
              { key: "sensor", label: "Sensor", values: ["No sensor", "Microwave sensor"], default: "No sensor", omit: "No sensor", lower: true },
              { key: "emergency", label: "Emergency", values: ["Standard", "Emergency 3 hour"], default: "Standard", omit: "Standard", lower: true },
            ],
            line: "LED bulkhead, IP65, {sensor}, {emergency}",
          },
        ],
      },
      {
        name: "Outdoor and security",
        parts: [
          {
            id: "flood",
            name: "LED floodlight",
            words: "security outdoor pir",
            options: [
              { key: "power", label: "Power", values: ["10W", "20W", "30W", "50W", "100W"] },
              { key: "sensor", label: "Sensor", values: ["No sensor", "PIR sensor"], default: "No sensor", omit: "No sensor" },
              { key: "colour", label: "Colour", values: ["Black", "White"], default: "Black", lower: true },
            ],
            line: "{power} LED floodlight, {sensor}, {colour}",
          },
          {
            id: "pir",
            name: "PIR sensor",
            hint: "IP55, outdoor",
            words: "motion detector",
            options: [{ key: "colour", label: "Colour", values: ["White", "Black"], default: "White", lower: true }],
            line: "PIR sensor, IP55, {colour}",
          },
        ],
      },
      {
        name: "Emergency lighting",
        parts: [
          {
            id: "em-bulkhead",
            name: "Emergency bulkhead",
            hint: "LED, 3 hour",
            words: "escape route maintained non-maintained",
            options: [{ key: "mode", label: "Mode", values: ["Non-maintained", "Maintained"], default: "Non-maintained", lower: true }],
            line: "LED emergency bulkhead, 3 hour, {mode}",
          },
          {
            id: "em-exit",
            name: "Emergency exit sign",
            hint: "LED, 3 hour",
            words: "running man legend",
            options: [{ key: "arrow", label: "Arrow", values: ["Down", "Left", "Right", "Up"], default: "Down", lower: true }],
            line: "LED emergency exit sign, {arrow} arrow, 3 hour",
          },
          { id: "em-downlight", name: "Emergency downlight", hint: "LED, 3 hour", words: "recessed", line: "LED emergency downlight, non-maintained, 3 hour" },
          { id: "em-key", name: "Emergency test key switch", words: "emergency lighting", line: "Emergency lighting test key switch" },
        ],
      },
    ],
  },
  {
    id: "containment",
    name: "Trunking & conduit",
    groups: [
      {
        name: "Trunking",
        parts: [
          {
            id: "mini-trunking",
            name: "Mini trunking",
            hint: "White PVC, 3m lengths",
            words: "self adhesive",
            options: [
              { key: "size", label: "Size", values: ["16 × 16mm", "25 × 16mm", "38 × 16mm", "38 × 25mm", "40 × 40mm"] },
              { key: "back", label: "Back", values: ["Self-adhesive", "Plain"], default: "Self-adhesive", lower: true },
            ],
            line: "{size} mini trunking, white, 3m length, {back}",
          },
          {
            id: "maxi-trunking",
            name: "PVC trunking",
            hint: "White, 3m lengths",
            words: "maxi 50x50 75x75 100x50 100x100",
            options: [{ key: "size", label: "Size", values: ["50 × 50mm", "75 × 75mm", "100 × 50mm", "100 × 100mm"] }],
            line: "{size} PVC trunking, white, 3m length",
          },
          {
            id: "dado",
            name: "Dado trunking",
            hint: "3m lengths",
            words: "skirting office compartment",
            options: [{ key: "compartments", label: "Compartments", values: ["2 compartment", "3 compartment"], default: "3 compartment" }],
            line: "Dado trunking, {compartments}, white, 3m length",
          },
          {
            id: "trunking-fittings",
            name: "Mini trunking fittings",
            words: "bend tee end cap angle accessories",
            options: [
              { key: "fitting", label: "Fitting", values: ["Flat bend", "Internal bend", "External bend", "Equal tee", "End cap"] },
              { key: "size", label: "Size", values: ["16 × 16mm", "25 × 16mm", "38 × 16mm", "38 × 25mm"] },
            ],
            line: "{fitting} for {size} mini trunking, white",
          },
        ],
      },
      {
        name: "Conduit",
        parts: [
          {
            id: "conduit",
            name: "PVC conduit",
            hint: "Heavy gauge, 3m lengths",
            words: "tube pipe round",
            options: [
              { key: "size", label: "Size", values: ["20mm", "25mm", "32mm"], default: "20mm" },
              { key: "colour", label: "Colour", values: ["White", "Black"], default: "White", lower: true },
            ],
            line: "{size} PVC conduit, heavy gauge, {colour}, 3m length",
          },
          {
            id: "conduit-fittings",
            name: "Conduit fittings",
            words: "coupler saddle box bend bush terminal angle tee through",
            options: [
              {
                key: "fitting",
                label: "Fitting",
                values: ["Coupler", "Spacer bar saddle", "Through box", "Angle box", "Tee box", "Terminal box", "Inspection bend", "Male bush"],
              },
              { key: "size", label: "Size", values: ["20mm", "25mm"], default: "20mm" },
              { key: "colour", label: "Colour", values: ["White", "Black"], default: "White", lower: true },
            ],
            line: "{fitting} for {size} conduit, {colour}",
          },
          {
            id: "flexible-conduit",
            name: "Flexible conduit",
            hint: "Sold by the metre",
            words: "contractors flex pvc",
            options: [{ key: "size", label: "Size", values: ["20mm", "25mm"], default: "20mm" }],
            line: "{size} flexible conduit, per metre",
            qty: 10,
          },
        ],
      },
      {
        name: "Boxes",
        parts: [
          {
            id: "junction-box",
            name: "Junction box",
            words: "jb maintenance free wago box",
            options: [{ key: "type", label: "Type", values: ["Maintenance-free", "30A, 4 terminal", "20A, 3 terminal", "60A, 3 terminal"], lower: true }],
            line: "Junction box, {type}",
          },
          {
            id: "adaptable-box",
            name: "Adaptable box",
            words: "steel pvc enclosure",
            options: [
              { key: "size", label: "Size", values: ["75 × 75 × 50mm", "100 × 100 × 50mm", "150 × 150 × 75mm"] },
              { key: "material", label: "Material", values: ["PVC", "Galvanised steel"], default: "PVC", lower: true },
            ],
            line: "{size} adaptable box, {material}",
          },
          {
            id: "ip-box",
            name: "Weatherproof junction box",
            hint: "IP66",
            words: "outdoor enclosure",
            options: [{ key: "size", label: "Size", values: ["Small", "Medium", "Large"], default: "Medium", lower: true }],
            line: "IP66 weatherproof junction box, {size}",
          },
        ],
      },
    ],
  },
  {
    id: "fixings",
    name: "Connectors & fixings",
    groups: [
      {
        name: "Connectors",
        parts: [
          {
            id: "lever-connectors",
            name: "Lever connectors",
            hint: "Wago 221 type",
            words: "wago 221 412 413 415 terminal",
            options: [
              { key: "ways", label: "Ways", values: ["2 way", "3 way", "5 way"] },
              { key: "pack", label: "Pack", values: ["Pack of 50", "Pack of 100"], default: "Pack of 50", lower: true },
            ],
            line: "{ways} lever connectors (Wago 221 type), {pack}",
          },
          {
            id: "connector-strip",
            name: "Connector strip",
            hint: "12 way",
            words: "chocolate block choc terminal",
            options: [{ key: "rating", label: "Rating", values: ["5A", "15A", "30A", "60A"], default: "15A" }],
            line: "{rating} connector strip, 12 way",
          },
          {
            id: "crimps",
            name: "Crimp terminals",
            hint: "Pack of 100",
            words: "ring spade butt fork lug",
            options: [
              { key: "size", label: "Size", values: ["Red (0.5–1.5mm²)", "Blue (1.5–2.5mm²)", "Yellow (4–6mm²)"] },
              { key: "type", label: "Type", values: ["Butt", "Ring", "Spade", "Fork"], lower: true },
            ],
            line: "{size} {type} crimps, pack of 100",
          },
          { id: "ferrules", name: "Bootlace ferrules", hint: "Assorted box", words: "crimp", line: "Bootlace ferrules, assorted box" },
        ],
      },
      {
        name: "Clips and ties",
        parts: [
          {
            id: "clips-te",
            name: "Cable clips for twin and earth",
            hint: "Box of 100",
            words: "t&e flat nail",
            options: [{ key: "size", label: "Cable", values: ["1.0mm²", "1.5mm²", "2.5mm²", "4mm²", "6mm²", "10mm²"] }],
            line: "Cable clips for {size} twin and earth, white, box of 100",
          },
          {
            id: "clips-fire",
            name: "Fire-rated cable clips",
            hint: "Metal, for escape routes",
            words: "metal fire clips 18th edition support",
            options: [{ key: "cable", label: "Cable", values: ["Up to 2.5mm² T&E", "4–6mm² T&E", "10mm² T&E", "Round cable"] }],
            line: "Fire-rated metal cable clips, {cable}, pack of 100",
          },
          {
            id: "clips-round",
            name: "Round cable clips",
            hint: "Box of 100",
            words: "swa flex",
            options: [{ key: "size", label: "Size", values: ["5–7mm", "7–10mm", "10–14mm", "14–20mm"] }],
            line: "Round cable clips, {size}, box of 100",
          },
          {
            id: "cable-ties",
            name: "Cable ties",
            hint: "Pack of 100",
            words: "zip ties tie wraps",
            options: [
              { key: "length", label: "Length", values: ["100mm", "200mm", "300mm", "370mm"], default: "200mm" },
              { key: "colour", label: "Colour", values: ["Black", "Natural"], default: "Black", lower: true },
            ],
            line: "{length} cable ties, {colour}, pack of 100",
          },
          {
            id: "grommets",
            name: "Blind grommets",
            hint: "Pack of 100",
            words: "grommet back box knockout",
            options: [{ key: "size", label: "Size", values: ["20mm", "25mm", "32mm"], default: "20mm" }],
            line: "{size} blind grommets, pack of 100",
          },
          { id: "grommet-strip", name: "Grommet strip", hint: "Sold by the metre", words: "edging metal box", line: "Grommet strip, per metre", qty: 5 },
        ],
      },
      {
        name: "Fixings",
        parts: [
          {
            id: "plasterboard-fixings",
            name: "Plasterboard fixings",
            hint: "Box of 100",
            words: "speedplug spring toggle cavity anchor hollow wall",
            options: [{ key: "type", label: "Type", values: ["Self-drill", "Spring toggle", "Cavity anchor"], default: "Self-drill" }],
            line: "{type} plasterboard fixings, box of 100",
          },
          {
            id: "wall-plugs",
            name: "Wall plugs",
            hint: "Box of 100",
            words: "rawlplug masonry",
            options: [{ key: "colour", label: "Colour", values: ["Yellow", "Red", "Brown"], default: "Red" }],
            line: "{colour} wall plugs, box of 100",
          },
          {
            id: "wood-screws",
            name: "Wood screws",
            hint: "Pozi countersunk, box of 200",
            words: "screws",
            options: [{ key: "size", label: "Size", values: ["3.5 × 25mm", "4 × 30mm", "4 × 40mm", "5 × 50mm", "5 × 75mm"] }],
            line: "{size} wood screws, box of 200",
          },
          {
            id: "accessory-screws",
            name: "Accessory screws",
            hint: "M3.5, for back boxes",
            words: "socket screws m3.5",
            options: [{ key: "length", label: "Length", values: ["25mm", "35mm", "40mm", "50mm"], default: "35mm" }],
            line: "M3.5 accessory screws, {length}, pack of 100",
          },
        ],
      },
      {
        name: "Tape and sleeving",
        parts: [
          {
            id: "insulation-tape",
            name: "Insulation tape",
            hint: "19mm × 20m",
            words: "pvc insulating electrical",
            options: [
              {
                key: "colour",
                label: "Colour",
                values: ["Black", "Red", "Blue", "Brown", "Grey", "Green/yellow", "White", "Yellow"],
                default: "Black",
                lower: true,
              },
            ],
            line: "Insulation tape, {colour}, 19mm × 20m",
          },
          {
            id: "sleeving",
            name: "Sleeving",
            hint: "100m reel",
            words: "earth sleeve green yellow brown blue",
            options: [
              { key: "colour", label: "Colour", values: ["Green/yellow", "Brown", "Blue", "Grey", "Black"], default: "Green/yellow" },
              { key: "size", label: "Size", values: ["3mm", "4mm", "6mm"], default: "3mm" },
            ],
            line: "{colour} sleeving, {size}, 100m reel",
          },
          { id: "amalgamating-tape", name: "Self-amalgamating tape", words: "waterproof", line: "Self-amalgamating tape, 25mm × 10m" },
        ],
      },
    ],
  },
  {
    id: "fire",
    name: "Fire & safety",
    groups: [
      {
        name: "Alarms",
        parts: [
          {
            id: "smoke-alarm",
            name: "Smoke alarm",
            hint: "Mains, with battery backup",
            words: "smoke detector fire optical ionisation interlinked",
            options: [
              { key: "sensor", label: "Sensor", values: ["Optical", "Ionisation", "Multi-sensor"], default: "Optical", lower: true },
              { key: "backup", label: "Backup", values: ["Rechargeable lithium", "Alkaline"], default: "Rechargeable lithium", lower: true },
            ],
            line: "Mains {sensor} smoke alarm, {backup} backup",
          },
          {
            id: "heat-alarm",
            name: "Heat alarm",
            hint: "Mains, with battery backup",
            words: "heat detector kitchen",
            options: [{ key: "backup", label: "Backup", values: ["Rechargeable lithium", "Alkaline"], default: "Rechargeable lithium", lower: true }],
            line: "Mains heat alarm, {backup} backup",
          },
          {
            id: "co-alarm",
            name: "Carbon monoxide alarm",
            words: "co detector boiler",
            options: [{ key: "power", label: "Power", values: ["Mains", "Battery, 10 year"], default: "Mains", lower: true }],
            line: "Carbon monoxide alarm, {power}",
          },
          { id: "rf-module", name: "Radio interlink module", hint: "For mains alarms", words: "rf interlink wireless", line: "Radio interlink module for mains alarms" },
        ],
      },
      {
        name: "Fire stopping",
        parts: [
          { id: "fire-foam", name: "Fire foam", hint: "Intumescent, 750ml", words: "intumescent fire stopping penetration", line: "Intumescent fire foam, 750ml" },
          { id: "fire-sealant", name: "Fire sealant", hint: "Intumescent, 310ml", words: "fire mastic intumescent", line: "Intumescent fire sealant, 310ml" },
          { id: "putty-pads", name: "Putty pads", hint: "For back boxes, pack of 10", words: "intumescent fire", line: "Intumescent putty pads for back boxes, pack of 10" },
          { id: "fire-hood", name: "Downlight fire hood", words: "cover loft", line: "Downlight fire hood" },
        ],
      },
      {
        name: "Labels and safe isolation",
        parts: [
          {
            id: "labels",
            name: "Warning labels",
            hint: "Pack of 10",
            words: "label sticker danger rcd test periodic inspection",
            options: [
              {
                key: "label",
                label: "Label",
                values: [
                  "Safety electrical connection",
                  "RCD test",
                  "Periodic inspection",
                  "Isolate before removing cover",
                  "Danger 400 volts",
                  "Dual supply",
                  "Mixed wiring colours",
                ],
              },
            ],
            line: "'{label}' labels, pack of 10",
          },
          {
            id: "lock-off",
            name: "Lock-off kit",
            words: "padlock safe isolation mcb lockout",
            options: [
              { key: "kit", label: "Kit", values: ["MCB lock-off with padlock", "Full kit with padlock and tags"], default: "MCB lock-off with padlock" },
            ],
            line: "{kit}",
          },
        ],
      },
    ],
  },
  {
    id: "heating",
    name: "Heating & ventilation",
    groups: [
      {
        name: "Ventilation",
        parts: [
          {
            id: "extractor-fan",
            name: "Extractor fan",
            hint: "Bathroom and kitchen",
            words: "fan timer humidistat axial",
            options: [
              { key: "size", label: "Size", values: ["100mm", "150mm"], default: "100mm" },
              { key: "control", label: "Control", values: ["Standard", "Timer", "Humidistat and timer", "Pull cord"], default: "Timer", lower: true },
            ],
            line: "{size} extractor fan, {control}",
          },
          {
            id: "inline-fan",
            name: "Inline fan kit",
            hint: "For ducted extraction",
            words: "mixed flow loft duct shower",
            options: [{ key: "size", label: "Size", values: ["100mm", "125mm", "150mm"], default: "100mm" }],
            line: "{size} inline fan kit, with timer",
          },
          {
            id: "ducting",
            name: "Flexible ducting",
            hint: "3m length",
            words: "duct hose pvc",
            options: [{ key: "size", label: "Size", values: ["100mm", "125mm", "150mm"], default: "100mm" }],
            line: "{size} flexible ducting, 3m",
          },
        ],
      },
      {
        name: "Water heating",
        parts: [
          {
            id: "immersion",
            name: "Immersion heater element",
            hint: "3kW",
            words: "element hot water cylinder tank",
            options: [{ key: "length", label: "Length", values: ["11 inch", "14 inch", "18 inch", "27 inch"] }],
            line: "3kW immersion heater element, {length}",
          },
          {
            id: "immersion-stat",
            name: "Immersion thermostat",
            words: "stat rod",
            options: [{ key: "length", label: "Length", values: ["11 inch", "18 inch"], default: "11 inch" }],
            line: "Immersion heater thermostat, {length}",
          },
        ],
      },
    ],
  },
  {
    id: "outdoor",
    name: "EV & outdoor",
    groups: [
      {
        name: "EV charging",
        parts: [
          {
            id: "ev-charger",
            name: "EV charger",
            hint: "7kW home charger",
            words: "car electric vehicle wallbox ohme zappi pod point hypervolt",
            options: [
              { key: "cable", label: "Cable", values: ["Tethered", "Untethered (socket)"], default: "Tethered", lower: true },
              {
                key: "make",
                label: "Make",
                values: ["Any make", "Ohme", "myenergi zappi", "Hypervolt", "Pod Point", "Andersen", "EO"],
                default: "Any make",
                omit: "Any make",
              },
            ],
            line: "7kW EV charger, {cable}, {make}",
          },
        ],
      },
      {
        name: "Outdoor",
        parts: [
          {
            id: "rotary-isolator",
            name: "Rotary isolator",
            hint: "IP65",
            words: "air conditioning heat pump ac",
            options: [
              { key: "rating", label: "Rating", values: ["20A", "32A", "40A", "63A"] },
              { key: "poles", label: "Poles", values: ["2 pole", "3 pole", "4 pole"], default: "2 pole" },
            ],
            line: "{rating} {poles} rotary isolator, IP65",
          },
          {
            id: "weatherproof-switch",
            name: "Weatherproof switch",
            hint: "IP66",
            words: "outdoor switch",
            options: [{ key: "gang", label: "Gangs", values: ["1 gang", "2 gang"], default: "1 gang" }],
            line: "{gang} IP66 weatherproof switch",
          },
        ],
      },
    ],
  },
  {
    id: "tools",
    name: "Tools & testing",
    groups: [
      {
        name: "Drilling and cutting",
        parts: [
          {
            id: "hole-saw",
            name: "Hole saw",
            words: "downlight cutter bimetal",
            options: [{ key: "size", label: "Size", values: ["35mm", "38mm", "64mm", "68mm", "70mm", "76mm", "83mm", "92mm"] }],
            line: "{size} hole saw",
          },
          { id: "arbor", name: "Hole saw arbor", words: "pilot drill mandrel", line: "Hole saw arbor with pilot drill" },
          {
            id: "sds-bit",
            name: "SDS drill bit",
            words: "sds plus masonry",
            options: [
              { key: "dia", label: "Diameter", values: ["5.5mm", "6.5mm", "8mm", "10mm", "12mm", "16mm", "22mm"] },
              { key: "length", label: "Length", values: ["160mm", "210mm", "310mm", "450mm", "600mm"], default: "160mm" },
            ],
            line: "SDS plus drill bit, {dia} × {length}",
          },
          {
            id: "flat-bit",
            name: "Wood flat bit",
            words: "spade bit joist",
            options: [{ key: "size", label: "Size", values: ["16mm", "20mm", "22mm", "25mm", "32mm"] }],
            line: "{size} wood flat bit",
          },
          {
            id: "blades",
            name: "Blades",
            hint: "Pack of 10",
            words: "hacksaw knife stanley",
            options: [{ key: "type", label: "Type", values: ["Junior hacksaw", "12 inch hacksaw", "Utility knife"] }],
            line: "{type} blades, pack of 10",
          },
          {
            id: "draw-tape",
            name: "Draw tape",
            words: "fish tape cable rods pull",
            options: [{ key: "length", label: "Length", values: ["15m", "30m"], default: "30m" }],
            line: "Draw tape, {length}",
          },
        ],
      },
      {
        name: "Testing",
        parts: [
          { id: "voltage-indicator", name: "Voltage indicator", hint: "Two-pole, GS38", words: "tester safe isolation", line: "Two-pole voltage indicator (GS38)" },
          { id: "proving-unit", name: "Proving unit", words: "voltage tester", line: "Proving unit" },
          { id: "socket-tester", name: "Socket tester", words: "plug in polarity", line: "Plug-in socket tester" },
          {
            id: "batteries",
            name: "Batteries",
            hint: "Pack of 4",
            words: "aa aaa 9v pp3 battery",
            options: [{ key: "type", label: "Type", values: ["AA", "AAA", "9V (PP3)", "CR2032"] }],
            line: "{type} batteries, pack of 4",
          },
        ],
      },
    ],
  },
];

/** A value as it reads inside a line: "White" → "white", but "IP65" and "PIR sensor" stay. */
function inLine(value: string, lower: boolean | undefined, atStart: boolean): string {
  if (!lower || atStart || !/^[A-Z][a-z]/.test(value)) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

/** The option values a part starts with (each option's default, if it has one). */
export function startingChoice(part: Part): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of part.options ?? []) if (o.default) out[o.key] = o.default;
  return out;
}

/** The options still to be chosen ("Size", "Rating"), in order. */
export function missingOptions(part: Part, choice: Record<string, string>): PartOption[] {
  return (part.options ?? []).filter((o) => !choice[o.key]);
}

/** The order line for a part and its choices: "32A Type B RCBO, 30mA Type A, Hager". */
export function partLine(part: Part, choice: Record<string, string>): string {
  let s = part.line ?? part.name;
  for (const o of part.options ?? []) {
    const v = choice[o.key] ?? o.default ?? "";
    const token = `{${o.key}}`;
    if (!v || v === o.omit) {
      // Leave the option out, with the comma or space that led into it.
      s = s.replace(new RegExp(`(,\\s*|\\s)?\\{${o.key}\\}`), "");
      continue;
    }
    const at = s.indexOf(token);
    if (at >= 0) s = s.slice(0, at) + inLine(v, o.lower, at === 0) + s.slice(at + token.length);
  }
  return s.replace(/\s{2,}/g, " ").trim();
}

/** Lines sold by the metre: the quantity is metres. */
export const isPerMetre = (line: string) => /per metre/i.test(line);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/²/g, "2")
    .replace(/×/g, "x")
    .replace(/[^a-z0-9.+/]+/g, " ")
    .trim();

function tokensOf(q: string): string[] {
  return norm(q.replace(/\bt\s*(?:&|and|n)\s*e\b/gi, "twin earth"))
    .split(" ")
    .filter((t) => t.length > 1 || /\d/.test(t));
}

export type PartHit = { part: Part; category: PartCategory; group: PartGroup; choice: Record<string, string> };

/**
 * Parts matching a search, best first, each with any option the words already pick
 * ("2.5 t&e" opens twin and earth with 2.5mm² chosen; "32a rcbo" picks 32A).
 */
export function searchParts(q: string, catalogue: PartCategory[] = PARTS_CATALOGUE, limit = 30): PartHit[] {
  const tokens = tokensOf(q);
  if (!tokens.length) return [];
  const hits: (PartHit & { score: number; order: number })[] = [];
  let order = 0;
  for (const category of catalogue) {
    for (const group of category.groups) {
      for (const part of group.parts) {
        order++;
        const values = (part.options ?? []).flatMap((o) => o.values);
        const name = norm(`${part.name} ${part.words ?? ""}`);
        const hay = norm([category.name, group.name, part.name, part.hint ?? "", part.words ?? "", ...values].join(" "));
        if (!tokens.every((t) => hay.includes(t))) continue;
        const score = tokens.filter((t) => name.includes(t)).length;
        const choice = startingChoice(part);
        for (const o of part.options ?? []) {
          for (const t of tokens) {
            if (!/\d/.test(t) && t.length < 3) continue;
            const exact = o.values.find((v) => norm(v) === t);
            const starts = exact ?? o.values.find((v) => norm(v).startsWith(t));
            if (starts) {
              choice[o.key] = starts;
              break;
            }
          }
        }
        hits.push({ part, category, group, choice, score, order });
      }
    }
  }
  return hits
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(({ part, category, group, choice }) => ({ part, category, group, choice }));
}
