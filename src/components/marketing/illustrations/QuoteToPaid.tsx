import IlloFrame from "./IlloFrame";
import { DOT, DOT_MONEY, FAINT, INK, KNOCKOUT, MONEY, MUTED } from "./stroke";

/**
 * Quote → invoice → paid, wired left to right (WEB-314). THE only blue
 * illustration: the invoice→paid wire and the paid terminal carry
 * brand-500, mirroring the app's blue-is-money rule.
 */

const MONEY_WIRE = "M370 175 H480";

export default function QuoteToPaid({ className }: { className?: string }) {
  return (
    <IlloFrame
      label="A quote document wired to an invoice, wired on to a paid terminal carrying blue current"
      glowX="78%"
      glowY="44%"
      className={className}
    >
      <svg viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg">
        {/* Quote — folded document */}
        <path d="M60 110 H132 L160 138 V240 H60 Z" {...KNOCKOUT} />
        <path d="M132 110 V138 H160" {...MUTED} />
        <path d="M76 158 H144 M76 174 H144 M76 190 H126" {...MUTED} />
        <path d="M76 206 H110" {...FAINT} />

        {/* Quote → invoice (onyx — nothing has been paid yet) */}
        <path d="M160 175 H270" {...INK} />
        <circle cx={160} cy={175} r={2.5} {...DOT} />
        <circle cx={270} cy={175} r={2.5} {...DOT} />

        {/* Invoice — folded document with a total rule */}
        <path d="M270 110 H342 L370 138 V240 H270 Z" {...KNOCKOUT} />
        <path d="M342 110 V138 H370" {...MUTED} />
        <path d="M286 158 H354 M286 174 H354" {...MUTED} />
        <path d="M286 210 H354" {...INK} />
        <path d="M286 215 H354" {...MUTED} />

        {/* Invoice → paid: the live wire (blue = money) */}
        <path d={MONEY_WIRE} {...MONEY} />
        <path d={MONEY_WIRE} pathLength={100} className="illo-current-money" />
        <circle cx={370} cy={175} r={2.5} {...DOT_MONEY} />
        <circle cx={480} cy={175} r={2.5} {...DOT_MONEY} />

        {/* Paid terminal */}
        <rect x={480} y={130} width={90} height={90} rx={10} {...MONEY} fill="var(--color-paper)" />
        <text
          x={525}
          y={187}
          textAnchor="middle"
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 32,
            fill: "var(--color-brand-500)",
          }}
        >
          £
        </text>
        <circle cx={570} cy={220} r={12} {...MONEY} fill="var(--color-paper)" />
        <path d="M564 220 l4.5 4.5 l8 -9" {...MONEY} />

        {/* Station labels */}
        <text x={110} y={300} textAnchor="middle" className="illo-label">
          Quote
        </text>
        <text x={320} y={300} textAnchor="middle" className="illo-label">
          Invoice
        </text>
        <text x={525} y={300} textAnchor="middle" className="illo-label">
          Paid
        </text>
      </svg>
    </IlloFrame>
  );
}
