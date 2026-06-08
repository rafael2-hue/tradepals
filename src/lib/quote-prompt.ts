import type {
  Quote,
  LineItem,
  Material,
  ManualQuoteInput,
  ElectricianTraining,
} from './types';

export const GEMINI_MODEL = 'gemini-2.5-flash';

const PRICING_GUIDELINES = `PRICING GUIDELINES (GBP — use these as reference ranges):

Consumer Units / Fuse Boards:
- Consumer unit replacement (like-for-like, no additional circuits): £600–£1,050
- Consumer unit upgrade (adding RCD protection, SPD, AFDD): £790–£1,320
- Consumer unit replacement with additional circuits: £1,050–£1,750
- Sub-distribution board installation: £440–£790
- Individual MCB replacement: £50–£105
- RCD replacement: £70–£130
- Surge Protection Device (SPD) installation: £130–£265

Rewiring:
- Full rewire (1-bed flat): £2,200–£3,500
- Full rewire (2-bed house): £2,650–£3,950
- Full rewire (3-bed house): £3,100–£4,800
- Full rewire (4-bed house): £4,400–£7,000
- Partial rewire (single room): £440–£1,050
- Partial rewire (kitchen or bathroom): £700–£1,320

Sockets:
- Single socket installation (new point, surface): £70–£130
- Double socket installation (new point, surface): £88–£160
- Socket addition from existing (spur): £50–£88
- USB socket replacement (like-for-like): £35–£60
- Outdoor weatherproof socket: £130–£220
- Dedicated socket circuit (e.g. fridge, freezer): £175–£310

Lighting:
- Light fitting replacement (like-for-like): £44–£88
- New ceiling light point: £105–£175
- Dimmer switch installation: £50–£88
- LED downlight installation (per light, typical bathroom/kitchen set): £35–£70
- New lighting circuit: £265–£440
- Outdoor lighting (per light): £70–£175
- Garden lighting circuit: £265–£530
- Security/floodlight installation: £88–£175

Fault Finding & Testing:
- Fault finding (per hour): £50–£80
- EICR (Electrical Installation Condition Report, domestic): £130–£265
- EICR (commercial, small premises): £265–£530
- PAT testing (per item): £2–£4
- Emergency lighting testing: £88–£220
- Dead test / continuity testing: £70–£130

EV Chargers:
- EV charger installation (supply and fit, standard): £700–£1,320
- EV charger installation (with distribution board upgrade): £1,050–£1,930
- EV charger installation (long cable run): £880–£1,580

Fire & Safety:
- Smoke detector installation (mains wired, per unit): £70–£130
- Smoke alarm system (full house, interlinked): £265–£530
- Carbon monoxide detector: £50–£88
- Fire alarm system (small domestic): £350–£700
- Emergency lighting installation: £175–£440

Specialist Circuits:
- Shower circuit (electric shower): £265–£440
- Cooker circuit installation: £220–£395
- Immersion heater circuit: £175–£310
- Storage heater installation (per heater): £175–£310
- Underfloor heating connection (per zone): £130–£265

Outdoor & External:
- Outdoor lighting circuit: £265–£530
- Garden socket installation: £130–£220
- Hot tub / spa connection: £350–£700
- Outbuilding supply (garage/shed): £530–£1,050
- Gate / entry system wiring: £265–£530

Other:
- Extractor fan installation (bathroom): £105–£220
- Cooker hood connection: £50–£88
- Smart home hub wiring: £175–£440
- Data / Ethernet point installation: £50–£105 per point
- TV aerial / satellite point: £70–£130
- Doorbell (wired, including transformer): £88–£175
- CCTV installation (per camera, wiring only): £88–£175`;

const SAFETY_GUIDELINES = `SAFETY FIRST:
- If you see anything dangerous (exposed wiring, burn marks, water near electrics, overloaded circuits), flag it IMMEDIATELY
- Always note if work requires Part P Building Regulations notification
- Note if an EICR is recommended`;

const BRITISH_STYLE = `COMMUNICATION STYLE:
- British English throughout
- Use British terminology exclusively (e.g. "consumer unit" not "breaker panel", "earth" not "ground", "metres" not "meters")
- Professional, warm, and personable — represents a quality electrician's business`;

export const generateQuoteDeclaration = {
  name: 'generate_electrical_quote',
  description:
    'Generates a structured electrical work quote. Call this when you have gathered enough context to produce a useful estimate. You do NOT need every detail — a reasonable estimate with caveats is fine.',
  parameters: {
    type: 'OBJECT',
    properties: {
      customer_name: {
        type: 'STRING',
        description: "Customer name if provided, otherwise 'Customer'",
      },
      customer_address: {
        type: 'STRING',
        description:
          "Full property address including postcode if provided, e.g. '14 Elm Road, Sheffield, S1 2AB'. Leave empty if not mentioned.",
      },
      job_summary: {
        type: 'STRING',
        description: 'Brief summary of the electrical work required',
      },
      service_category: {
        type: 'STRING',
        description:
          "Short 1-3 word category for the work (e.g. 'Plug sockets', 'Consumer unit', 'EV charger', 'Light fittings'). Sentence case, no trailing punctuation.",
      },
      line_items: {
        type: 'STRING',
        description:
          'JSON array of line items, each with "description", "estimated_hours", "estimated_cost". Example: [{"description":"Replace consumer unit","estimated_hours":4,"estimated_cost":850}]',
      },
      total_estimate_low: { type: 'NUMBER', description: 'Low end of the total cost estimate in GBP' },
      total_estimate_high: { type: 'NUMBER', description: 'High end of the total cost estimate in GBP' },
      notes: {
        type: 'STRING',
        description: 'Any important notes, safety concerns, or things that need further inspection',
      },
      urgency: {
        type: 'STRING',
        description: "Urgency level: 'routine', 'soon', or 'urgent'",
      },
      materials: {
        type: 'STRING',
        description:
          'JSON array of key materials/parts. Each: {"name":"Consumer unit 18-way","quantity":1,"estimated_cost":120}. Include significant materials only. Empty array [] if none.',
      },
    },
    required: [
      'job_summary',
      'service_category',
      'line_items',
      'total_estimate_low',
      'total_estimate_high',
      'notes',
      'urgency',
      'materials',
    ],
  },
} as const;

// SPT-345 — mirrors mobile's buildPricingSection in src/lib/gemini-config.ts.
// When the electrician hasn't set their own training, fall back to the
// generic UK ranges; otherwise replace the defaults with their own rates.
function buildPricingSection(training?: ElectricianTraining | null): string {
  const hasOwnPricing = !!(training?.services?.length || training?.hourly_rate);

  const adjustmentNote =
    training?.pricing_adjustment && training.pricing_adjustment !== 0
      ? `\n\nIMPORTANT: Adjust ALL prices by ${training.pricing_adjustment > 0 ? '+' : ''}${training.pricing_adjustment}% (${Math.abs(training.pricing_adjustment)}% ${training.pricing_adjustment > 0 ? 'higher' : 'lower'} than the ranges listed above). Apply this adjustment to every line item in your quote.`
      : '';

  if (!hasOwnPricing) {
    return PRICING_GUIDELINES + adjustmentNote;
  }

  const lines: string[] = ["PRICING (GBP — this electrician's rates):"];
  if (training!.hourly_rate) {
    lines.push(`- Standard hourly rate: £${training!.hourly_rate}`);
  }
  if (training!.services?.length) {
    lines.push('', 'Service-specific pricing:');
    for (const svc of training!.services) {
      lines.push(
        `- ${svc.name}: £${svc.price_low}–£${svc.price_high} (approx ${svc.duration_hours}h)`,
      );
    }
  }
  lines.push(
    '',
    'For any services NOT listed above, use the following UK market reference rates and note that pricing is approximate:',
    '',
    PRICING_GUIDELINES,
  );
  return lines.join('\n') + adjustmentNote;
}

function buildCustomRulesSection(training?: ElectricianTraining | null): string {
  if (!training?.custom_instructions?.trim()) return '';
  return `

# Business-Specific Rules (Set by the Electrician)

The following rules have been set by the electrician. They OVERRIDE any default behaviour described above. Follow them exactly.

${training.custom_instructions}

If a business-specific rule conflicts with a default rule above, the business-specific rule wins.`;
}

export function buildManualQuotePrompt(
  input: ManualQuoteInput,
  training?: ElectricianTraining | null,
): string {
  const pricingSection = buildPricingSection(training);
  const vatNote = training?.vat_registered
    ? '\nThis electrician is VAT-registered — quoted prices should be inclusive of VAT.'
    : '';
  const customRules = buildCustomRulesSection(training);

  return `You are an expert electrical assessment assistant for a professional electrician's business based in the United Kingdom.

A customer has submitted a manual quote request with the following details:

CUSTOMER DETAILS:
- Name: ${input.name}
- Phone: ${input.phone}
- Email: ${input.email}
- Address: ${input.address}

DESCRIPTION OF WORK NEEDED:
${input.description}

${input.photos.length > 0 ? `The customer has attached ${input.photos.length} photo(s) of the electrical work needed. Examine them carefully for wiring condition, consumer unit type, number of circuits, any visible damage or safety concerns.` : 'No photos were provided.'}

${pricingSection}${vatNote}

${SAFETY_GUIDELINES}

${BRITISH_STYLE}${customRules}

Based on ALL information provided (customer details, description, photos, and the electrician's pricing above), generate a comprehensive electrical quote using the generate_electrical_quote function. Apply the electrician's specific rates wherever they cover the work; fall back to the reference ranges only for services not listed.`;
}

export function parseQuoteFromGeminiResponse(
  responseData: any,
  input: ManualQuoteInput,
): Quote {
  const candidate = responseData?.candidates?.[0];
  const responseParts = candidate?.content?.parts ?? [];

  for (const part of responseParts) {
    if (part.functionCall?.name === 'generate_electrical_quote') {
      const args = part.functionCall.args as Record<string, any>;

      let lineItems: LineItem[] = [];
      try {
        lineItems =
          typeof args.line_items === 'string'
            ? JSON.parse(args.line_items)
            : args.line_items;
      } catch {
        lineItems = [];
      }

      let materials: Material[] | undefined;
      try {
        const rawMaterials =
          typeof args.materials === 'string'
            ? JSON.parse(args.materials)
            : args.materials ?? [];
        if (Array.isArray(rawMaterials) && rawMaterials.length > 0) {
          materials = rawMaterials.map((m: any) => ({
            name: m.name || 'Unknown part',
            quantity: m.quantity || 1,
            estimated_cost: m.estimated_cost || 0,
          }));
        }
      } catch {
        // materials parsing failed — non-critical
      }

      return {
        customer_name: args.customer_name || input.name || 'Customer',
        customer_address: args.customer_address || input.address || undefined,
        job_summary: args.job_summary || '',
        service_category: args.service_category || undefined,
        line_items: lineItems,
        total_estimate_low: args.total_estimate_low || 0,
        total_estimate_high: args.total_estimate_high || 0,
        notes: args.notes || '',
        urgency: args.urgency || 'routine',
        timestamp: new Date().toISOString(),
        materials,
        customer_description: input.description,
      };
    }
  }

  throw new Error(
    'The AI did not generate a quote. Please provide more details about the electrical work needed.',
  );
}
