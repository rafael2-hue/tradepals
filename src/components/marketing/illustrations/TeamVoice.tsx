import IlloFrame from "./IlloFrame";
import { DOT, FAINT, INK, KNOCKOUT, LINE, MUTED } from "./stroke";

/**
 * The phone listening (waveform + orb) wired to hard-hat teammates, with a
 * lead passing from one to another (WEB-314). Pure onyx.
 */

const PASS_WIRE = "M458 100 H508 Q520 100 520 112 V192";

/** A hard-hat avatar inside a circle node at (cx, cy). */
function HardHat({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={28} {...KNOCKOUT} />
      <path d={`M${cx - 9} ${cy - 6} Q${cx} ${cy - 18} ${cx + 9} ${cy - 6}`} {...INK} />
      <path d={`M${cx - 12} ${cy - 6} H${cx + 12}`} {...MUTED} />
      <circle cx={cx} cy={cy + 1} r={6} {...INK} />
      <path d={`M${cx - 13} ${cy + 16} Q${cx} ${cy + 4} ${cx + 13} ${cy + 16}`} {...INK} />
    </g>
  );
}

export default function TeamVoice({ className }: { className?: string }) {
  return (
    <IlloFrame
      label="A phone with a voice waveform wired to three hard-hat teammates, passing a lead between them"
      glowX="42%"
      glowY="45%"
      className={className}
    >
      <svg viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg">
        {/* Phone */}
        <rect x={120} y={70} width={110} height={230} rx={16} {...KNOCKOUT} />
        <rect x={132} y={86} width={86} height={198} rx={8} {...LINE} />
        <path d="M160 78 H190" {...MUTED} />
        {/* waveform */}
        {[
          [145, 10],
          [155, 20],
          [165, 30],
          [175, 40],
          [185, 30],
          [195, 20],
          [205, 10],
        ].map(([x, h]) => (
          <path key={x} d={`M${x} ${150 - h / 2} V${150 + h / 2}`} {...INK} />
        ))}
        {/* the orb */}
        <circle cx={175} cy={230} r={14} {...INK} />
        <path d="M166 235 a11 11 0 0 0 18 0" {...FAINT} />

        {/* Traces to the team */}
        <path d="M230 100 H402" {...INK} />
        <path d="M230 220 H492" {...INK} />
        <path d="M230 280 H340 Q352 280 352 292 V308 Q352 320 364 320 H382" {...INK} />
        {[
          [230, 100],
          [402, 100],
          [230, 220],
          [492, 220],
          [230, 280],
          [382, 320],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.5} {...DOT} />
        ))}

        {/* The team */}
        <HardHat cx={430} cy={100} />
        <HardHat cx={520} cy={220} />
        <HardHat cx={410} cy={320} />

        {/* Passing a lead: A → B */}
        <path d={PASS_WIRE} {...INK} />
        <path d={PASS_WIRE} pathLength={100} className="illo-current" />
        <circle cx={458} cy={100} r={2.5} {...DOT} />
        <circle cx={520} cy={192} r={2.5} {...DOT} />

        <text x={175} y={332} textAnchor="middle" className="illo-label">
          Voice
        </text>
        <text x={410} y={368} textAnchor="middle" className="illo-label">
          Team
        </text>
      </svg>
    </IlloFrame>
  );
}
