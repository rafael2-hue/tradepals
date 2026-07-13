import IlloFrame from "./IlloFrame";
import { DASH, DOT, FAINT, INK, KNOCKOUT, LINE, MUTED } from "./stroke";

/**
 * The signature hero (WEB-314): a UK consumer unit whose breakers are the
 * product pillars — QUOTE / INVOICE / CERTS / TEAM — with circuit traces
 * fanning out to the artifact each one powers (quote doc, invoice, BS 7671
 * certificate, the phone). Pure onyx: no blue outside the get-paid piece.
 */

/** Breaker module geometry — x is the module's left edge. */
const BREAKERS = [
  { x: 200, amp: "B32", circuit: "QUOTE" },
  { x: 254, amp: "B40", circuit: "INVOICE" },
  { x: 308, amp: "B16", circuit: "CERTS" },
  { x: 362, amp: "B20", circuit: "TEAM" },
] as const;

/** Wall-exit heights for the four circuit traces (cable glands at x=420). */
const GLANDS = [170, 220, 300, 350];

// The quote trace — duplicated with pathLength for the animated current.
const QUOTE_TRACE = "M420 170 H600 Q612 170 612 158 V137 Q612 125 624 125 H656";

export default function HeroBoard({ className }: { className?: string }) {
  return (
    <IlloFrame
      label="A consumer unit with breakers labelled quote, invoice, certs and team, wired to the documents and phone they power"
      glowX="27%"
      glowY="48%"
      sheet="TradePals · SHT 01 · Rev A"
      className={className}
    >
      <svg viewBox="0 0 960 560" xmlns="http://www.w3.org/2000/svg">
        {/* ── Consumer unit ─────────────────────────────────────────── */}
        <rect x={100} y={140} width={320} height={240} rx={12} {...KNOCKOUT} />
        <rect x={112} y={152} width={296} height={216} rx={8} {...LINE} />
        {[
          [124, 164],
          [396, 164],
          [124, 356],
          [396, 356],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.5} {...FAINT} />
        ))}
        <text x={132} y={188} className="illo-label">
          TradePals
        </text>
        <text x={388} y={188} textAnchor="end" className="illo-label">
          DB-01
        </text>

        {/* Main switch */}
        <rect x={132} y={200} width={52} height={90} rx={4} {...INK} />
        <rect x={148} y={225} width={20} height={40} rx={3} {...INK} />
        <rect x={152} y={229} width={12} height={14} rx={2} {...DOT} />
        <text x={158} y={216} textAnchor="middle" className="illo-label">
          100A
        </text>

        {/* Breakers */}
        {BREAKERS.map(({ x, amp, circuit }) => (
          <g key={circuit}>
            <rect x={x} y={200} width={40} height={90} rx={4} {...INK} />
            <rect x={x + 10} y={225} width={20} height={40} rx={3} {...INK} />
            <rect x={x + 14} y={229} width={12} height={14} rx={2} {...DOT} />
            <text x={x + 20} y={216} textAnchor="middle" className="illo-label">
              {amp}
            </text>
            {/* drop to the busbar */}
            <path d={`M${x + 20} 290 V316`} {...MUTED} />
            <circle cx={x + 20} cy={316} r={2.5} {...DOT} />
            <text x={x + 20} y={344} textAnchor="middle" className="illo-label">
              {circuit}
            </text>
          </g>
        ))}

        {/* Busbar */}
        <path d="M158 290 V316" {...MUTED} />
        <circle cx={158} cy={316} r={2.5} {...DOT} />
        <path d="M158 316 H382" {...MUTED} />

        {/* Dimension line — the regs, drawn like a drawing note */}
        <path d="M100 406 V418 M420 406 V418" {...FAINT} />
        <path d="M100 412 H420" {...DASH} />
        <text x={260} y={438} textAnchor="middle" className="illo-label">
          BS 7671 · 18th Edition
        </text>

        {/* ── Circuit traces out of the board ───────────────────────── */}
        <path d={QUOTE_TRACE} {...INK} />
        <path d="M420 220 H736 Q748 220 748 232 V243 Q748 255 760 255 H776" {...INK} />
        <path d="M420 300 H600 Q612 300 612 312 V363 Q612 375 624 375 H656" {...INK} />
        <path d="M420 350 H548 Q560 350 560 362 V473 Q560 485 572 485 H788" {...INK} />
        {/* current pulse along the quote circuit */}
        <path d={QUOTE_TRACE} pathLength={100} className="illo-current" />
        {/* cable glands on the wall */}
        {GLANDS.map((y) => (
          <rect key={y} x={414} y={y - 5} width={12} height={10} rx={2} {...KNOCKOUT} />
        ))}
        {/* terminal dots at the artifact ends */}
        {[
          [656, 125],
          [776, 255],
          [656, 375],
          [788, 485],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.5} {...DOT} />
        ))}

        {/* ── Artifacts ─────────────────────────────────────────────── */}
        {/* Quote — folded document */}
        <path d="M660 70 H726 L750 94 V180 H660 Z" {...KNOCKOUT} />
        <path d="M726 70 V94 H750" {...MUTED} />
        <path d="M674 116 H736 M674 132 H736 M674 148 H720" {...MUTED} />

        {/* Invoice — folded document with a total rule */}
        <path d="M780 200 H846 L870 224 V310 H780 Z" {...KNOCKOUT} />
        <path d="M846 200 V224 H870" {...MUTED} />
        <path d="M794 246 H856 M794 262 H856 M794 278 H836" {...MUTED} />
        <path d="M794 292 H856" {...INK} />
        <path d="M794 297 H856" {...MUTED} />

        {/* Certificate — results grid + seal */}
        <rect x={660} y={320} width={90} height={110} rx={4} {...KNOCKOUT} />
        <path d="M674 340 H736" {...MUTED} />
        <path d="M674 348 H716" {...FAINT} />
        <rect x={674} y={358} width={62} height={36} {...LINE} />
        <path d="M674 376 H736 M694 358 V394 M716 358 V394" {...LINE} />
        <path d="M679 366 l3.5 3.5 l6 -7" {...INK} />
        <path d="M721 384 l3.5 3.5 l6 -7" {...INK} />
        <path d="M674 414 H700" {...MUTED} />
        <circle cx={728} cy={410} r={11} {...INK} />
        <path d="M722 410 l4.5 4.5 l8 -9" {...INK} />

        {/* Phone — the app, listening */}
        <rect x={792} y={370} width={70} height={140} rx={12} {...KNOCKOUT} />
        <rect x={802} y={382} width={50} height={116} rx={6} {...LINE} />
        <path d="M818 376 H838" {...MUTED} />
        {[
          [809, 8],
          [815, 16],
          [821, 26],
          [827, 34],
          [833, 26],
          [839, 16],
          [845, 8],
        ].map(([x, h]) => (
          <path key={x} d={`M${x} ${430 - h / 2} V${430 + h / 2}`} {...INK} />
        ))}
        <circle cx={827} cy={470} r={10} {...INK} />
        <path d="M820 473 a9 9 0 0 0 14 0" {...FAINT} />
      </svg>
    </IlloFrame>
  );
}
