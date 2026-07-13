import IlloFrame from "./IlloFrame";
import { DOT, FAINT, INK, KNOCKOUT, LINE, MUTED } from "./stroke";

/**
 * A BS 7671-style certificate with a multifunction tester wired into its
 * results table (WEB-314) — the tests feed the certificate. Pure onyx.
 */

const LEAD_1 = "M400 280 H352 Q340 280 340 268 V168 Q340 156 328 156 H280";
const LEAD_2 = "M400 300 H332 Q320 300 320 288 V216 Q320 204 308 204 H280";

/** Dial tick marks — [x1, y1, x2, y2] around the dial centre (450, 262). */
const DIAL_TICKS = [
  [428, 262, 423, 262],
  [434.4, 246.4, 430.9, 242.9],
  [450, 240, 450, 235],
  [465.6, 246.4, 469.1, 242.9],
  [472, 262, 477, 262],
];

export default function CertificateIllo({ className }: { className?: string }) {
  return (
    <IlloFrame
      label="An electrical certificate with a results table, wired to the multifunction tester filling it in"
      glowX="30%"
      glowY="47%"
      className={className}
    >
      <svg viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg">
        {/* Certificate form */}
        <rect x={90} y={60} width={190} height={260} rx={4} {...KNOCKOUT} />
        <path d="M108 88 H208" {...MUTED} />
        <path d="M108 98 H196" {...FAINT} />
        <text x={262} y={92} textAnchor="end" className="illo-label">
          EICR
        </text>
        {/* results table */}
        <rect x={108} y={120} width={144} height={96} {...LINE} />
        <path d="M144 120 V216 M180 120 V216 M216 120 V216" {...LINE} />
        <path d="M108 144 H252 M108 168 H252 M108 192 H252" {...LINE} />
        {/* passed tests */}
        <path d="M120 131 l4 4 l7 -8" {...INK} />
        <path d="M156 155 l4 4 l7 -8" {...INK} />
        <path d="M192 179 l4 4 l7 -8" {...INK} />
        {/* signature + seal */}
        <path d="M108 286 H180" {...MUTED} />
        <circle cx={240} cy={280} r={15} {...INK} />
        <path d="M232 280 l6 6 l11 -12" {...INK} />

        {/* Test leads into the table rows */}
        <path d={LEAD_1} {...INK} />
        <path d={LEAD_1} pathLength={100} className="illo-current" />
        <path d={LEAD_2} {...INK} />
        <circle cx={280} cy={156} r={2.5} {...DOT} />
        <circle cx={280} cy={204} r={2.5} {...DOT} />
        <circle cx={400} cy={280} r={2.5} {...DOT} />
        <circle cx={400} cy={300} r={2.5} {...DOT} />

        {/* Multifunction tester */}
        <rect x={400} y={140} width={150} height={180} rx={12} {...KNOCKOUT} />
        <rect x={416} y={156} width={118} height={56} rx={4} {...LINE} />
        <text
          x={475}
          y={190}
          textAnchor="middle"
          className="illo-label"
          style={{ fontSize: 16, fill: "var(--color-muted)" }}
        >
          0.02 Ω
        </text>
        {/* dial */}
        <circle cx={450} cy={262} r={28} {...INK} />
        {DIAL_TICKS.map(([x1, y1, x2, y2]) => (
          <path key={`${x1}-${y1}`} d={`M${x1} ${y1} L${x2} ${y2}`} {...FAINT} />
        ))}
        <path d="M450 262 L436.9 248.9" {...INK} />
        <circle cx={450} cy={262} r={2.5} {...DOT} />
        {/* range buttons */}
        <rect x={492} y={244} width={16} height={10} rx={2} {...LINE} />
        <rect x={492} y={262} width={16} height={10} rx={2} {...LINE} />

        <text x={475} y={348} textAnchor="middle" className="illo-label">
          MFT
        </text>
      </svg>
    </IlloFrame>
  );
}
