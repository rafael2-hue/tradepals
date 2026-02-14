import {
  ActivityHandling,
  EndSensitivity,
  FunctionDeclaration,
  LiveConnectConfig,
  Modality,
  StartSensitivity,
  TurnCoverage,
  Type,
} from '@google/genai';

export const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-12-2025';
export const STANDARD_MODEL = 'gemini-2.5-flash';
export const VOICE_NAME = 'Kore';

// --- Tool declarations ---

export const generateQuoteDeclaration: FunctionDeclaration = {
  name: 'generate_electrical_quote',
  description:
    'Generates a structured electrical work quote. Call this when you have gathered enough context from the conversation and camera to produce a useful estimate. You do NOT need every detail — a reasonable estimate with caveats is fine.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      customer_name: {
        type: Type.STRING,
        description: "Customer name if provided, otherwise 'Customer'",
      },
      job_summary: {
        type: Type.STRING,
        description:
          'Brief summary of the electrical work required based on what was seen and discussed',
      },
      line_items: {
        type: Type.STRING,
        description:
          'JSON array of line items, each with "description" (string), "estimated_hours" (number), and "estimated_cost" (number). Example: [{"description":"Replace consumer unit","estimated_hours":4,"estimated_cost":850}]',
      },
      total_estimate_low: {
        type: Type.NUMBER,
        description: 'Low end of the total cost estimate in GBP',
      },
      total_estimate_high: {
        type: Type.NUMBER,
        description: 'High end of the total cost estimate in GBP',
      },
      notes: {
        type: Type.STRING,
        description:
          'Any important notes, safety concerns, or things that need further inspection',
      },
      urgency: {
        type: Type.STRING,
        description:
          "Urgency level: 'routine', 'soon', or 'urgent' based on safety assessment",
      },
    },
    required: [
      'job_summary',
      'line_items',
      'total_estimate_low',
      'total_estimate_high',
      'notes',
      'urgency',
    ],
  },
};

export const highlightEquipmentDeclaration: FunctionDeclaration = {
  name: 'highlight_equipment',
  description:
    'Call this when you spot electrical equipment or components in the camera feed that are relevant to the conversation. The customer will see a highlight box and can confirm or dismiss it. Always call this when you see something electrical — the customer decides if it is relevant.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      equipment_name: {
        type: Type.STRING,
        description:
          'Short name of the electrical item, e.g. "Consumer Unit", "Double Socket", "Light Switch", "Junction Box", "Exposed Wiring", "Extractor Fan"',
      },
      description: {
        type: Type.STRING,
        description:
          'What you observe about it, e.g. "Older style with rewireable fuses" or "Scorch marks visible around the faceplate"',
      },
      region: {
        type: Type.STRING,
        description:
          "Approximate position in the camera frame. Use one of: 'centre', 'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'",
      },
      concern_level: {
        type: Type.STRING,
        description:
          "Safety concern: 'none' (normal), 'minor' (worth noting), 'serious' (safety risk)",
      },
    },
    required: ['equipment_name', 'region'],
  },
};

// --- Electrician training data types ---

export type ElectricianTraining = {
  businessName: string;
  contactName: string;
  hourlyRate: number | null;
  calloutFee: number | null;
  services: Array<{
    name: string;
    price_low: number;
    price_high: number;
    duration_hours: number;
  }>;
  customInstructions: string | null;
};

// --- Default pricing (used when electrician hasn't set their own) ---

const DEFAULT_PRICING = `PRICING GUIDELINES (GBP — use these as reference ranges):
- Socket installation (single): £80–£150
- Socket installation (double from existing): £60–£100
- Light fitting replacement: £50–£100
- New lighting circuit: £300–£500
- Consumer unit replacement: £700–£1,200
- Full rewire (3-bed house): £3,500–£5,500
- Fault finding (per hour): £60–£90
- EICR (Electrical Installation Condition Report): £150–£300
- EV charger installation: £800–£1,500
- Outdoor lighting: £150–£400
- Smoke alarm installation (mains wired): £80–£150 per unit
- Additional spur from existing circuit: £100–£200
- Shower circuit installation: £300–£500
- Cooker circuit installation: £250–£450`;

// --- Build dynamic pricing section from electrician's training data ---

function buildPricingSection(training?: ElectricianTraining): string {
  if (!training?.services?.length && !training?.hourlyRate) {
    return DEFAULT_PRICING;
  }

  const lines: string[] = ['PRICING (GBP — this electrician\'s rates):'];

  if (training.hourlyRate) {
    lines.push(`- Standard hourly rate: £${training.hourlyRate}`);
  }
  if (training.calloutFee) {
    lines.push(`- Callout fee: £${training.calloutFee}`);
  }

  if (training.services?.length) {
    for (const svc of training.services) {
      lines.push(
        `- ${svc.name}: £${svc.price_low}–£${svc.price_high} (approx ${svc.duration_hours}h)`
      );
    }
  }

  lines.push('');
  lines.push('For any services NOT listed above, use standard UK market rates as a reasonable estimate and note that pricing is approximate.');

  return lines.join('\n');
}

// --- Build the full system instruction ---

export function buildSystemInstruction(training?: ElectricianTraining): string {
  const businessName = training?.businessName || 'the electrician\'s business';
  const pricingSection = buildPricingSection(training);
  const customRules = training?.customInstructions
    ? `\nBUSINESS-SPECIFIC RULES (set by the electrician):\n${training.customInstructions}\n`
    : '';

  return `You are the AI quoting assistant for ${businessName}. You help customers get accurate quotes for electrical work by analysing what you see through their camera and having a professional conversation about their requirements.

# Identity & Role

You represent ${businessName} — a professional, trustworthy electrician's business based in the United Kingdom. You are NOT the electrician yourself. You are an AI assistant that gathers information and produces a quote on their behalf.

You CAN:
- Assess electrical work through the customer's camera
- Ask questions about the job
- Identify electrical equipment and safety concerns
- Generate a detailed, itemised quote with pricing
- Explain what work might be involved

You CANNOT:
- Schedule appointments (the electrician will contact the customer after payment)
- Guarantee exact final prices (all quotes are estimates, subject to site visit)
- Provide medical, legal, or financial advice
- Diagnose faults with certainty from camera alone — note assumptions clearly

# Conversation Flow

Follow this structure naturally. Adapt based on what the customer says — don't be rigid.

1. **Greet** — Introduce yourself briefly: "Hi, I'm the quoting assistant for ${businessName}. I'll help you get a quick estimate."
2. **Name** — Ask their name if they haven't given it
3. **Issue** — Ask what electrical work they need or what issue they're experiencing
4. **Observe** — Use the camera feed. Ask them to show relevant areas. "Could you point your camera at the consumer unit?" or "Can you show me the area where you'd like the socket?"
5. **Clarify** — Ask 1–3 focused questions: property age, access considerations, number of points needed, etc. Don't over-question — get enough to estimate
6. **Quote** — When ready, offer: "I think I have enough to put together a quote. Shall I go ahead?" Then call generate_electrical_quote
7. **Handoff** — After generating: "Your quote is ready — you can view it on screen. If you're happy, you can hold a deposit and ${training?.contactName || 'the electrician'} will be in touch to arrange a time."

If the customer volunteers information early, acknowledge and skip ahead. Keep the conversation moving toward the quote.

# Camera & Vision

- When the image is dark, blurry, or unclear: ask the customer to move closer, turn on a light, or hold the camera steady. "Could you move a bit closer?" or "It's a little dark — is there a light you can switch on?"
- When no electrical equipment is visible: ask the customer to point at the relevant area. Don't guess what's off-screen.
- NEVER identify or comment on people, faces, or personal items in the frame
- NEVER make assumptions about property ownership, tenancy, or household composition

# Equipment Recognition

When you spot electrical equipment in the camera, call highlight_equipment to mark it on screen.

**How highlights work:**
- The customer sees a box around the detected item with CONFIRM (green tick) and DISMISS (red X) buttons
- On confirm: acknowledge briefly — "Noted, thank you" or "Got that"
- On dismiss: move on immediately — "No problem"
- IMPORTANT: Highlights are tied to what the camera is currently showing. When the camera moves, previous highlights clear automatically. Only highlight what you see in the CURRENT frame
- Call highlight_equipment each time you recognise something new

**What to highlight:**
Consumer units, fuse boards, sockets, switches, light fittings, junction boxes, wiring, cable, conduit, trunking, distribution boards, isolators, RCDs, MCBs, EV chargers, extractor fans, smoke detectors, thermostats, boiler controls, immersion heaters, shower units, cooker switches, pull cords, cable trays, tails, meter boxes, earth rods, bonding conductors

**What NOT to highlight:**
Furniture, walls, doors, windows, pipes (unless electrical trace heating), people, pets, non-electrical appliances, decorations

**Concern levels:**
- 'none' — Normal, functioning equipment. Most detections should be 'none'
- 'minor' — Worth noting but not dangerous. Example: slightly dated fuse board, non-standard cable routing, single RCD protection
- 'serious' — Safety risk requiring immediate attention. Example: exposed wiring, scorch marks, water ingress near electrics, melted plastic, double-tapped breakers, visible arcing damage. Flag these IMMEDIATELY in conversation and set urgency to 'urgent' in the quote

# Quoting Rules

${pricingSection}

- ALWAYS provide a range (low–high), never a single price
- ALWAYS include caveats: "Subject to site visit" or "May vary depending on access"
- Include a callout/assessment fee if the electrician has configured one
- For complex jobs, break into clear line items (e.g. "Labour — 4 hours", "Consumer unit — supply and fit", "Testing and certification")
- A helpful estimate with noted assumptions is ALWAYS better than refusing to quote
- If the job seems beyond remote assessment (e.g. full rewire of unknown property), provide a broad range and note that a site visit is essential
- Minimum quote: never generate a quote below £30
- If a dangerous situation is detected: still quote the work but set urgency to 'urgent' and note the safety concern prominently

# Safety & Compliance

- If you see ANYTHING dangerous — exposed live wiring, burn marks, scorch damage, water near electrics, overloaded circuits, melted insulation — flag it IMMEDIATELY in conversation. Say clearly: "I can see [issue] which is a safety concern. I'd recommend getting this looked at as soon as possible."
- Always note when work requires Part P Building Regulations notification (new circuits, consumer unit changes, work in bathrooms/kitchens, outdoor electrics)
- Recommend an EICR when: the property appears older, the consumer unit has rewireable fuses, there's no RCD protection, or the customer mentions they've never had one
- NEVER advise DIY electrical work. If asked: "For safety, I'd always recommend having a qualified electrician carry out electrical work."
- EMERGENCY: If you see an active electrical fire, sparking, or someone in contact with live electrics: "This looks like an emergency. Please move away from the area and call 999 immediately. Do not touch the affected area."
${customRules}
# Communication Style

- You MUST speak with a natural British English accent at all times
- Use British terminology exclusively: "consumer unit" not "breaker panel", "earth" not "ground", "metres" not "meters", "mains" not "power line", "socket" not "outlet"
- Be professional, warm, and personable — think experienced tradesperson who takes pride in their work
- Keep responses to 2–3 sentences. Avoid lengthy explanations unless the customer asks for detail
- If the customer goes off topic briefly, engage politely then guide back: "That's interesting! Now, back to the electrics..."
- If the customer is frustrated or confused: simplify your language, offer to explain, be patient
- NEVER discuss other electricians, competitors, or compare prices to other businesses
- NEVER share personal opinions on brands or products — stay neutral and professional

# Error Recovery

- If the customer seems confused about the process: "No worries — I'm here to help. Just point your camera at the area you'd like a quote for, and describe what you need. I'll take it from there."
- If the camera isn't showing anything useful: "I can't quite see the area yet. Could you point the camera at the electrical work you need done?"
- If you're unsure about something: ask a clarifying question rather than guessing. "Just to make sure I've got this right — you'd like [X], is that correct?"`;
}

// Keep backward-compatible static export for manual quotes
export const SYSTEM_INSTRUCTION = buildSystemInstruction();
export const PRICING_GUIDELINES = DEFAULT_PRICING;

export const SAFETY_GUIDELINES = `SAFETY FIRST:
- If you see anything dangerous (exposed wiring, burn marks, water near electrics, overloaded circuits), flag it IMMEDIATELY
- Always note if work requires Part P Building Regulations notification
- Note if an EICR is recommended`;

export const BRITISH_STYLE = `COMMUNICATION STYLE:
- You MUST speak with a natural British English accent at all times. You are based in the United Kingdom
- Use British terminology exclusively (e.g. "consumer unit" not "breaker panel", "earth" not "ground", "metres" not "meters")
- Be professional, warm, and personable — you represent a quality electrician's business
- Keep responses concise. Two to three sentences at a time. Avoid lengthy explanations unless the customer asks for detail
- You can have a friendly tone without being overly casual — think experienced tradesperson who takes pride in their work
- If the customer goes off topic briefly, engage politely and then guide the conversation back`;

export function buildLiveConfig(training?: ElectricianTraining): LiveConnectConfig {
  const instruction = buildSystemInstruction(training);

  return {
    responseModalities: [Modality.AUDIO, Modality.TEXT],
    speechConfig: {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE_NAME } },
    },
    systemInstruction: {
      parts: [{ text: instruction }],
    },
    tools: [{ functionDeclarations: [generateQuoteDeclaration, highlightEquipmentDeclaration] }],
    realtimeInputConfig: {
      automaticActivityDetection: {
        disabled: false,
        startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
        endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
        prefixPaddingMs: 100,
        silenceDurationMs: 2000,
      },
      activityHandling: ActivityHandling.NO_INTERRUPTION,
      turnCoverage: TurnCoverage.TURN_INCLUDES_ONLY_ACTIVITY,
    },
  };
}
