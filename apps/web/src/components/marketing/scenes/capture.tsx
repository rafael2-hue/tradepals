import type { CSSProperties } from "react";
import { Bell, Camera, Check, Download, FileText, Pencil, ShieldCheck, Sparkles, Warning } from "@/lib/icons";
import Scene from "./Scene";
import {
  Accent,
  Avatar,
  Backdrop,
  Bar,
  Caret,
  Card,
  Chip,
  Glyph,
  Layer,
  Pending,
  Photo,
  Progress,
  Ring,
  Row,
  Scan,
  T,
  Tick,
  Typed,
} from "./kit";

/**
 * Capture's scenes — the photos, the certificate filling in, the check. They share
 * one story so the site reads as one job: Flat 2, Crescent Ct, the board, the
 * circuit chart and the handwritten test sheet from /public/capture.
 *
 * Colour carries meaning across every scene: violet is the AI (reading, filling,
 * "Filled by AI"), green is a pass or a save, amber wants a second look, coral is
 * the person on the tools (recording, editing, the camera).
 */

const BOARD = "/capture/sample-board.svg";
const CHART = "/capture/sample-chart.svg";
const SHEET = "/capture/sample-sheet.svg";

/** Sheet zoomed on the circuit rows; row 2's Zs (0.45) sits at the ring. */
const SHEET_ROWS = { x: -62, y: -8, w: 230 };
/** Sheet zoomed on row 5, where the Zs is smudged (1.36 or 1.38). */
const SHEET_SMUDGE = { x: -76, y: -76, w: 250 };
/** Sheet zoomed out to the whole table. */
const SHEET_TABLE = { x: -37, y: -30, w: 200 };

const at = (s: number) => ({ ["--at" as string]: `${s}s` }) as CSSProperties;

/* ── Hero ─────────────────────────────────────────────────────────────────── */

/**
 * The hero. The test sheet is read, one reading is ringed, the same reading types
 * into its box on the certificate, and the tick takes the check on a part.
 */
export function CaptureHeroScene({ className }: { className?: string }) {
  return (
    <Scene label="A photo of a handwritten test sheet with Zs 0.45 ringed, and the same reading filled into the certificate" ratio="10 / 9" autoplay className={className}>
      <Backdrop hue="violet" x={0} y={46} w={46} h={51} round="full" float={2} />
      <Backdrop hue="amber" x={62} y={0} w={34} h={38} round="full" at={0.2} float={1} />

      {/* The other two photos, peeking out from under the sheet. */}
      <Layer x={1} y={7} w={48} rotate={-8} at={0} z={1}>
        <Photo src={BOARD} ratio="4 / 5" />
      </Layer>
      <Layer x={7} y={1} w={48} rotate={5} at={0.08} z={1}>
        <Photo src={CHART} ratio="4 / 5" />
      </Layer>
      <Layer x={2} y={3} w={52} at={0.16} z={1}>
        <Photo src={SHEET} ratio="4 / 5" crop={SHEET_ROWS} priority>
          <Scan at={0.9} />
          <Ring x={44.6} y={34.6} w={7.4} h={5.4} at={1.15} tone="violet" />
        </Photo>
      </Layer>

      {/* The certificate, filling in. */}
      <Layer r={0} b={0} w={62} at={0.35} z={2}>
        <Card lift>
          <div style={{ padding: "3.4cqw 3.8cqw 2.6cqw" }}>
            <div className="flex items-baseline justify-between">
              <T s={2.4} weight="semibold">Condition Report</T>
              <T s={2} tone="faint">4 of 12</T>
            </div>
            <div style={{ marginTop: "1.8cqw" }}>
              <Progress value={34} at={2.55} />
            </div>
          </div>
          {[34, 26].map((w) => (
            <Row key={w}>
              <Tick />
              <Bar w={w} />
            </Row>
          ))}
          <div className="border-t border-line bg-canvas" style={{ padding: "3cqw 3.8cqw" }}>
            <T s={2.1} tone="faint">Circuit 2 · Kitchen sockets</T>
            <div className="flex" style={{ marginTop: "2cqw", gap: "1.8cqw" }}>
              <span className="relative rounded-[1.2cqw] border border-line bg-paper" style={{ padding: "1.5cqw 2.3cqw" }}>
                <T s={1.9} tone="faint">Zs</T>
                <span className="block font-semibold leading-tight tracking-[-0.02em] text-ink" style={{ fontSize: "3.6cqw" }}>
                  <Typed at={1.45} n={6}>0.45 Ω</Typed>
                </span>
                <Ring x={0} y={0} w={100} h={100} at={1.85} tone="violet" />
              </span>
              {[0, 1].map((i) => (
                <span key={i} className="flex flex-1 flex-col justify-center rounded-[1.2cqw] border border-line bg-paper" style={{ gap: "1.3cqw", padding: "0 2.2cqw" }}>
                  <Bar w="45%" h={1.1} />
                  <Bar w="72%" h={1.6} />
                </span>
              ))}
            </div>
          </div>
          {[30, 22].map((w) => (
            <Row key={w}>
              <Pending />
              <Bar w={w} />
            </Row>
          ))}
        </Card>
      </Layer>

      <Layer x={38} y={24} at={1.35} enter="pop" float={0.4} z={3}>
        <Chip icon={Sparkles} tone="violet">
          Filled by AI
        </Chip>
      </Layer>
      <Layer x={30} b={9} at={2.05} enter="pop" float={1.3} z={3}>
        <Accent icon={Check} tone="green" press at={-1.5} />
      </Layer>
    </Scene>
  );
}

/* ── Capture: the three moments ──────────────────────────────────────────── */

/** Three photos in, read together. */
export function PhotosInScene() {
  return (
    <Scene label="Photos of the board, the circuit chart and the test sheet being read together">
      <Backdrop hue="amber" x={2} y={6} w={50} h={84} round="full" float={2.2} />
      <Layer x={2} y={20} w={38} rotate={-7} at={0} z={1}>
        <Photo src={BOARD} />
      </Layer>
      <Layer x={9} y={10} w={38} rotate={2} at={0.12} z={1}>
        <Photo src={CHART} />
      </Layer>
      <Layer x={15} y={30} w={38} rotate={7} at={0.24} z={1}>
        <Photo src={SHEET} crop={SHEET_TABLE} lift>
          <Scan at={0.8} />
        </Photo>
      </Layer>

      <Layer r={2} y={12} w={44} at={0.45} z={2}>
        <Card lift>
          <div style={{ padding: "3.2cqw 3.6cqw" }}>
            <div className="flex items-center" style={{ gap: "1.4cqw" }}>
              <Sparkles className="h-[2.8cqw] w-[2.8cqw] text-scene-violet" />
              <T s={2.4} weight="semibold">Reading 3 photos</T>
            </div>
            <div style={{ marginTop: "2cqw" }}>
              <Progress value={100} at={0.9} dur={2.2} tone="violet" />
            </div>
          </div>
          {[
            [24, 1.4],
            [30, 1.8],
            [20, 2.2],
            [27, 2.6],
          ].map(([w, t]) => (
            <Row key={t}>
              <Layer enter="pop" at={t} className="!static">
                <Tick />
              </Layer>
              <Bar w={w} />
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={48} b={14} at={1.1} enter="pop" float={0.6} z={3}>
        <Accent icon={Sparkles} tone="violet" size={9} />
      </Layer>
    </Scene>
  );
}

/** The Schedule of Test Results filling row by row, from the sheet. */
const SCHEDULE: [string, string, string, string, string][] = [
  ["1", "0.21", ">999", "0.45", "18"],
  ["2", "0.21", ">999", "0.45", "18"],
  ["3", "0.28", ">999", "0.52", "21"],
  ["4", "0.94", ">999", "1.18", "19"],
  ["5", "1.12", ">999", "1.36", "22"],
];

export function ScheduleFillScene() {
  const cols = "grid-cols-[0.6fr_1fr_1fr_1fr_1fr_0.5fr]";
  return (
    <Scene label="The Schedule of Test Results filling in row by row from the handwritten sheet">
      <Backdrop hue="green" x={14} y={46} w={86} h={54} />
      <Layer x={27} y={4} w={73} at={0} z={1}>
        <Card lift>
          <div className="flex items-center justify-between" style={{ padding: "3cqw 3.6cqw 2cqw" }}>
            <T s={2.4} weight="semibold">Schedule of Test Results</T>
            <Chip icon={Sparkles} tone="violet" className="!shadow-none">
              From your notes
            </Chip>
          </div>
          <div className={`grid ${cols} items-center border-t border-line text-faint`} style={{ padding: "1.6cqw 3.6cqw", fontSize: "1.9cqw" }}>
            {["Cct", "R1+R2", "IR MΩ", "Zs Ω", "RCD ms", ""].map((h) => (
              <span key={h} className="font-medium">
                {h}
              </span>
            ))}
          </div>
          {SCHEDULE.map((row, i) => (
            <div
              key={row[0]}
              className={`grid ${cols} items-center border-t border-line font-medium text-ink tabular-nums`}
              style={{ padding: "1.7cqw 3.6cqw", fontSize: "2.3cqw" }}
            >
              {row.map((v, j) => (
                <span key={j}>
                  <Typed at={0.5 + i * 0.32 + j * 0.06} n={v.length}>
                    {v}
                  </Typed>
                </span>
              ))}
              <Layer enter="pop" at={0.85 + i * 0.32} className="!static flex justify-end">
                <Tick size={2.8} />
              </Layer>
            </div>
          ))}
          <div className={`grid ${cols} items-center border-t border-line`} style={{ padding: "1.7cqw 3.6cqw", fontSize: "2.3cqw" }}>
            <span className="font-medium text-faint">6</span>
            <span>
              <Caret h={2.6} />
            </span>
          </div>
        </Card>
      </Layer>
      <Layer x={0} y={36} w={25} rotate={-5} at={0.2} float={0.8} z={2}>
        <Photo src={SHEET} crop={SHEET_TABLE} lift>
          <Scan at={0.6} />
        </Photo>
      </Layer>
    </Scene>
  );
}

/** A short pen stroke for a signature line. */
function Signature({ at: t = 0 }: { at?: number }) {
  return (
    <svg viewBox="0 0 120 30" className="block h-auto w-full overflow-visible text-ink" aria-hidden>
      <path
        d="M4 22c6-12 10-16 12-13 2 4-6 14-2 13 5-1 8-14 12-12 3 2-3 11 1 11 4 0 6-9 10-8 3 1-1 8 3 8 5 0 9-10 14-9 3 1 0 6 3 6 6-1 12-8 20-7 6 1 10 4 17 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray="1"
        className="s-in s-stroke"
        style={{ ...at(t), ["--dur" as string]: "1.5s" } as CSSProperties}
      />
    </svg>
  );
}

/** A certificate page: the printed form, simplified, signed at the foot. */
export function CertificatePage({
  title,
  sign,
  hue = "green",
}: {
  title: string;
  sign?: number;
  hue?: "amber" | "green" | "coral" | "violet";
}) {
  return (
    <Card lift className="flex flex-col" style={{ aspectRatio: "1 / 1.25", padding: "3.4cqw" }}>
      <div className="flex items-start justify-between" style={{ gap: "2cqw" }}>
        <div>
          <T s={1.7} tone="faint" weight="semibold" className="uppercase tracking-[0.06em]">
            Certificate
          </T>
          <T s={2.5} weight="semibold" className="mt-[0.6cqw]">
            {title}
          </T>
        </div>
        <Glyph icon={ShieldCheck} hue={hue} size={5.4} />
      </div>
      <div className="grid grid-cols-2" style={{ marginTop: "3cqw", gap: "1.6cqw 2.4cqw" }}>
        {[60, 80, 70, 50, 85, 65].map((w, i) => (
          <span key={i} className="flex flex-col" style={{ gap: "0.8cqw" }}>
            <Bar w="40%" h={0.9} />
            <Bar w={`${w}%`} h={1.3} />
          </span>
        ))}
      </div>
      <div className="mt-auto border-t border-line" style={{ paddingTop: "2cqw" }}>
        <div style={{ width: "62%" }}>{sign !== undefined ? <Signature at={sign} /> : <Bar w="80%" h={1.4} />}</div>
        <T s={1.7} tone="faint" className="mt-[0.8cqw]">
          {sign !== undefined ? "Signed" : "Signature"}
        </T>
      </div>
    </Card>
  );
}

/** Saved on the job, photos alongside, signed, ready to download. */
export function SavedToJobScene() {
  return (
    <Scene label="The certificate saved on the job with the photos alongside, signed and ready to download">
      <Backdrop hue="green" x={50} y={2} w={48} h={70} round="full" float={2} />
      <Layer x={2} y={6} w={56} at={0} z={1}>
        <Card>
          <div className="flex items-center" style={{ padding: "3cqw 3.4cqw", gap: "2cqw" }}>
            <Avatar initials="MC" tone="coral" size={5.4} />
            <div>
              <T s={2.5} weight="semibold">Flat 2, Crescent Ct</T>
              <T s={2} tone="faint" className="mt-[0.6cqw]">
                Maureen Clarke
              </T>
            </div>
          </div>
          <Row>
            <Glyph icon={FileText} hue="amber" size={4.4} />
            <Bar w={22} />
          </Row>
          <Row className="bg-canvas">
            <Glyph icon={ShieldCheck} hue="green" size={4.4} />
            <T s={2.2} weight="semibold">Condition Report</T>
          </Row>
          <div className="flex border-t border-line" style={{ gap: "1.6cqw", padding: "2.4cqw 3.4cqw 3cqw" }}>
            {[BOARD, CHART, SHEET].map((src, i) => (
              <Layer key={src} enter="pop" at={0.9 + i * 0.12} className="!static w-1/3">
                <Photo src={src} border={0.5} className="!shadow-none" />
              </Layer>
            ))}
          </div>
        </Card>
      </Layer>
      <Layer r={4} y={8} w={40} at={0.35} z={2} rotate={3}>
        <CertificatePage title="Condition Report" sign={1.3} />
      </Layer>
      <Layer x={8} b={5} at={2.2} enter="pop" float={0.3} z={3}>
        <Chip icon={Check} tone="green" solid>
          Saved to job
        </Chip>
      </Layer>
      <Layer r={1} b={10} at={2.6} enter="pop" float={1.1} z={3}>
        <Accent icon={Download} size={9} press at={-2} />
      </Layer>
    </Scene>
  );
}

/* ── Trust: in control ───────────────────────────────────────────────────── */

function Padlock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 72" className={className} aria-hidden>
      <path d="M16 30V20a16 16 0 0 1 32 0v10" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      <rect x="6" y="30" width="52" height="40" rx="8" fill="currentColor" />
      <circle cx="32" cy="48" r="5" fill="white" />
      <rect x="29.5" y="49" width="5" height="10" rx="2.5" fill="white" />
    </svg>
  );
}

/** Your photos, read to fill the certificate, never used for training. */
export function PrivacyScene() {
  return (
    <Scene label="A photo kept private: read to fill in the certificate and never used to train models">
      <Backdrop hue="green" x={56} y={0} w={40} h={58} round="full" float={1.5} />
      <Layer r={10} y={6} w={22} at={0.1} enter="pop" float={2} z={1}>
        <Padlock className="block h-auto w-full text-scene-green" />
      </Layer>
      <Layer x={6} y={8} w={44} rotate={-4} at={0.12} z={1}>
        <Photo src={BOARD} />
      </Layer>
      <Layer x={32} y={40} w={52} at={0.4} z={2}>
        <Card lift>
          <div className="flex items-center" style={{ padding: "3.2cqw 3.6cqw", gap: "2.2cqw" }}>
            <Glyph icon={ShieldCheck} hue="green" size={6} />
            <div className="flex-1">
              <T s={2.6} weight="semibold">Your photos, your job</T>
              <div className="flex flex-col" style={{ gap: "1cqw", marginTop: "1.4cqw" }}>
                <Bar w="85%" h={1.1} />
                <Bar w="60%" h={1.1} />
              </div>
            </div>
          </div>
        </Card>
      </Layer>
      <Layer x={10} b={6} at={1.2} enter="pop" float={0.5} z={3}>
        <Chip icon={Check} tone="green">
          Never used for training
        </Chip>
      </Layer>
    </Scene>
  );
}

/** One part at a time: done parts fold away, this part is open, the next waits. */
export function CheckPartsScene() {
  return (
    <Scene label="Checking a certificate one part at a time: earlier parts ticked, this circuit open with its readings">
      <Backdrop hue="amber" x={4} y={20} w={92} h={60} />
      <Layer x={18} y={4} w={60} at={0} z={1}>
        <Card>
          {[30, 24].map((w, i) => (
            <Row key={w} className={i === 0 ? "border-t-0" : ""}>
              <Tick />
              <Bar w={w} />
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={12} y={28} w={72} at={0.3} z={2}>
        <Card lift>
          <div style={{ padding: "3.2cqw 3.6cqw" }}>
            <T s={2.1} tone="faint">Circuit 3</T>
            <T s={3.2} weight="semibold" className="mt-[0.6cqw]">
              Downstairs sockets
            </T>
            <div className="grid grid-cols-3" style={{ marginTop: "2.4cqw", gap: "1.6cqw" }}>
              {[
                ["Zs", "0.52 Ω"],
                ["IR", ">999 MΩ"],
                ["RCD", "21 ms"],
              ].map(([k, v], i) => (
                <span key={k} className="rounded-[1.2cqw] border border-line bg-canvas" style={{ padding: "1.5cqw 2cqw" }}>
                  <T s={1.9} tone="faint">{k}</T>
                  <span className="block font-semibold text-ink" style={{ fontSize: "2.8cqw" }}>
                    <Typed at={0.8 + i * 0.25} n={v.length}>
                      {v}
                    </Typed>
                  </span>
                </span>
              ))}
            </div>
          </div>
        </Card>
      </Layer>
      <Layer x={20} y={80} w={56} at={1.7} z={1}>
        <Card>
          <Row className="border-t-0">
            <Pending />
            <Bar w={26} />
          </Row>
        </Card>
      </Layer>
      <Layer r={4} y={22} at={1.4} enter="pop" float={0.7} z={3}>
        <Accent icon={Check} tone="green" press at={-1.2} />
      </Layer>
      <Layer r={2} y={2} at={0.6} enter="drop" z={3}>
        <Chip>4 of 12</Chip>
      </Layer>
    </Scene>
  );
}

/** A smudged reading on the sheet, ringed, and flagged for a second look. */
export function FlagScene() {
  return (
    <Scene label="A smudged reading on the test sheet, ringed, and flagged on the certificate as 1.36 or 1.38">
      <Backdrop hue="amber" x={40} y={30} w={60} h={70} round="full" float={2} />
      <Layer x={2} y={14} w={54} at={0} z={1}>
        <Photo src={SHEET} crop={SHEET_SMUDGE}>
          <Ring x={44.2} y={47.2} w={8.6} h={6.4} at={0.9} dashed tone="amber" />
        </Photo>
      </Layer>
      <Layer r={3} y={40} w={50} at={0.4} z={2}>
        <Card lift>
          <div style={{ padding: "3.2cqw 3.6cqw" }}>
            <div className="flex items-center" style={{ gap: "1.2cqw" }}>
              <Warning className="h-[2.6cqw] w-[2.6cqw] text-scene-amber" />
              <T s={2.1} tone="faint">Circuit 5 · Zs</T>
            </div>
            <div className="flex items-baseline" style={{ gap: "1.6cqw", marginTop: "1cqw" }}>
              <T s={4.2} weight="semibold">1.36 Ω</T>
              <T s={2.4} tone="muted">or 1.38?</T>
            </div>
            <div className="flex" style={{ gap: "1.4cqw", marginTop: "2.4cqw" }}>
              <span className="rounded-[1.2cqw] border border-line bg-paper font-medium text-ink shadow-button" style={{ padding: "1.4cqw 2.4cqw", fontSize: "2.2cqw" }}>
                It&apos;s right
              </span>
              <span className="flex items-center justify-center rounded-[1.2cqw] border border-line bg-paper text-ink shadow-button" style={{ width: "5.2cqw", fontSize: "2.4cqw" }}>
                <Pencil className="h-[1em] w-[1em]" />
              </span>
            </div>
          </div>
        </Card>
      </Layer>
      <Layer x={47} y={6} at={1.2} enter="pop" float={0.4} z={3}>
        <Accent icon={Warning} tone="amber" size={9} />
      </Layer>
    </Scene>
  );
}

/** Tap the pen: the part opens as its boxes and the value is changed in place. */
export function FixScene() {
  return (
    <Scene label="Fixing a reading: the circuit opens as its boxes and Zs is changed to 1.38">
      <Backdrop hue="coral" x={0} y={16} w={62} h={84} round="full" float={1.8} />
      <Layer x={6} y={8} w={64} at={0} z={2}>
        <Card lift>
          <div style={{ padding: "3.2cqw 3.6cqw" }}>
            <T s={2.1} tone="faint">Circuit 5</T>
            <T s={3} weight="semibold" className="mt-[0.6cqw]">
              Smoke alarms
            </T>
            <div className="grid grid-cols-2" style={{ marginTop: "2.4cqw", gap: "1.6cqw" }}>
              <span className="relative rounded-[1.2cqw] border border-line bg-paper" style={{ padding: "1.6cqw 2.2cqw" }}>
                <T s={1.9} tone="faint">Zs Ω</T>
                <span className="flex items-center font-semibold text-ink" style={{ fontSize: "3cqw" }}>
                  1.3<Typed at={1.1} n={1}>8</Typed>
                  <Caret h={3} at={1.2} />
                </span>
                <Ring x={0} y={0} w={100} h={100} at={0.7} tone="coral" />
              </span>
              {[
                ["R1+R2 Ω", "1.12"],
                ["IR MΩ", ">999"],
                ["RCD ms", "22"],
              ].map(([k, v]) => (
                <span key={k} className="rounded-[1.2cqw] border border-line bg-canvas" style={{ padding: "1.6cqw 2.2cqw" }}>
                  <T s={1.9} tone="faint">{k}</T>
                  <span className="block font-semibold text-ink" style={{ fontSize: "3cqw" }}>
                    {v}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </Card>
      </Layer>
      <Layer r={4} b={4} w={34} rotate={3} at={0.5} float={0.9} z={1}>
        <Photo src={SHEET} crop={SHEET_SMUDGE} />
      </Layer>
      <Layer x={64} y={4} at={0.3} enter="pop" float={0.3} z={3}>
        <Accent icon={Pencil} tone="coral" size={9} press at={-3.4} />
      </Layer>
    </Scene>
  );
}

/* ── On the phone (no device frames — the screen is the picture) ─────────── */

function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const v = pos[0] === "t" ? { top: "6%" } : { bottom: "6%" };
  const h = pos[1] === "l" ? { left: "5%" } : { right: "5%" };
  return (
    <span
      className="s-pulse absolute border-white"
      style={{
        ...v,
        ...h,
        width: "9%",
        height: "12%",
        borderTopWidth: pos[0] === "t" ? "0.6cqw" : 0,
        borderBottomWidth: pos[0] === "b" ? "0.6cqw" : 0,
        borderLeftWidth: pos[1] === "l" ? "0.6cqw" : 0,
        borderRightWidth: pos[1] === "r" ? "0.6cqw" : 0,
        borderRadius: "0.8cqw",
      }}
    />
  );
}

/** The camera: the board in the frame, the shutter, the photos already taken. */
export function CameraScene() {
  return (
    <Scene label="Photographing the board with Capture, with the chart and test sheet already taken">
      <Backdrop hue="coral" x={0} y={10} w={80} h={90} round="full" float={2} />
      <Layer x={8} y={4} w={62} at={0} z={1}>
        <div className="relative">
          <Photo src={BOARD} lift border={0.8} />
          <span className="pointer-events-none absolute inset-[0.8cqw]">
            {(["tl", "tr", "bl", "br"] as const).map((p) => (
              <Corner key={p} pos={p} />
            ))}
            <span className="s-flash absolute inset-0 rounded-[1.2cqw] bg-white" style={at(-2.4)} />
          </span>
        </div>
      </Layer>
      <Layer x={33} b={4} at={0.6} enter="pop" z={3}>
        <span className="s-press flex items-center justify-center rounded-full bg-white shadow-lift" style={{ width: "11cqw", height: "11cqw", ...at(-2.4) }}>
          <span className="block rounded-full bg-scene-coral" style={{ width: "7.6cqw", height: "7.6cqw" }} />
        </span>
      </Layer>
      <Layer r={4} y={10} w={22} at={1.1} enter="right" rotate={3} z={2}>
        <Photo src={CHART} />
      </Layer>
      <Layer r={6} y={44} w={22} at={1.4} enter="right" rotate={-3} z={2}>
        <Photo src={SHEET} crop={SHEET_TABLE} />
      </Layer>
      <Layer r={2} b={8} at={1.8} enter="pop" float={0.5} z={3}>
        <Chip icon={Camera} tone="coral">
          3 photos
        </Chip>
      </Layer>
    </Scene>
  );
}

/** Every part ticked before you pack up. A phone's screen, without the phone. */
export function DoneOnSiteScene() {
  return (
    <Scene label="Every part of the certificate ticked on site, ready to complete">
      <Backdrop hue="green" x={22} y={14} w={60} h={80} />
      <Layer x={4} y={18} w={28} rotate={-5} at={0.2} z={1}>
        <Photo src={BOARD} ratio="4 / 5" />
      </Layer>
      <Layer x={36} y={4} w={31} at={0} z={2}>
        <Card lift className="flex flex-col" style={{ aspectRatio: "9 / 17", padding: "3.2cqw 3cqw" }}>
          <T s={2.4} weight="semibold">Condition Report</T>
          <T s={1.9} tone="faint" className="mt-[0.6cqw]">
            12 of 12 checked
          </T>
          <div style={{ marginTop: "1.6cqw" }}>
            <Progress value={100} at={0.5} dur={1.8} />
          </div>
          <div className="flex flex-col" style={{ marginTop: "2.4cqw", gap: "2.1cqw" }}>
            {[18, 22, 15, 20, 17, 21].map((w, i) => (
              <span key={i} className="flex items-center" style={{ gap: "1.6cqw" }}>
                <Layer enter="pop" at={0.6 + i * 0.22} className="!static">
                  <Tick size={2.8} />
                </Layer>
                <Bar w={w} h={1.1} />
              </span>
            ))}
          </div>
          <span className="s-press mt-auto flex items-center justify-center rounded-[1.4cqw] bg-ink font-semibold text-paper" style={{ padding: "2cqw", fontSize: "2.3cqw", ...at(-1) }}>
            Complete
          </span>
        </Card>
      </Layer>
      <Layer r={4} y={58} at={2.3} enter="pop" float={0.6} z={3}>
        <Chip icon={Check} tone="green" solid>
          Saved to job
        </Chip>
      </Layer>
    </Scene>
  );
}

/** Saved on site, seen in the office: the job updates and a note pops in. */
export function OfficeSeesItScene() {
  return (
    <Scene label="A certificate saved on site appearing straight away on the job in the office">
      <Backdrop hue="violet" x={0} y={0} w={64} h={84} />
      <Layer x={3} y={8} w={70} at={0} z={1}>
        <Card>
          <div className="flex items-center border-b border-line" style={{ gap: "1cqw", padding: "1.8cqw 2.6cqw" }}>
            {(["bg-scene-coral", "bg-scene-amber", "bg-scene-green"] as const).map((c) => (
              <span key={c} className={`block rounded-full ${c}`} style={{ width: "1.4cqw", height: "1.4cqw" }} />
            ))}
          </div>
          <div className="flex">
            <div className="flex flex-col border-r border-line" style={{ gap: "1.8cqw", padding: "2.6cqw", width: "24%" }}>
              {[70, 55, 80, 60, 50].map((w, i) => (
                <Bar key={i} w={`${w}%`} h={1.1} tone={i === 1 ? "faint" : "line"} />
              ))}
            </div>
            <div className="flex-1">
              <div style={{ padding: "2.6cqw 3cqw" }}>
                <T s={2.5} weight="semibold">Flat 2, Crescent Ct</T>
                <T s={1.9} tone="faint" className="mt-[0.6cqw]">
                  Maureen Clarke
                </T>
              </div>
              <Row>
                <Glyph icon={FileText} hue="amber" size={4} />
                <Bar w={20} />
              </Row>
              <Layer enter="left" at={1.5} className="!static">
                <Row className="bg-canvas">
                  <Glyph icon={ShieldCheck} hue="green" size={4} />
                  <T s={2.1} weight="semibold">Condition Report</T>
                  <span className="ml-auto rounded-[0.8cqw] bg-scene-green font-semibold text-white" style={{ padding: "0.6cqw 1.2cqw", fontSize: "1.7cqw" }}>
                    New
                  </span>
                </Row>
              </Layer>
              <Row>
                <Glyph icon={FileText} hue="coral" size={4} />
                <Bar w={16} />
              </Row>
            </div>
          </div>
        </Card>
      </Layer>

      <Layer r={2} y={20} w={30} at={0.3} z={2}>
        <Card lift style={{ padding: "2.6cqw" }}>
          <div className="flex items-center" style={{ gap: "1.4cqw" }}>
            <Avatar initials="SH" tone="amber" size={4.6} />
            <div>
              <T s={2} weight="semibold">Sam</T>
              <T s={1.7} tone="faint">On site</T>
            </div>
          </div>
          <div className="rounded-[1.2cqw] bg-canvas" style={{ marginTop: "2.2cqw", padding: "2cqw" }}>
            <div className="flex items-center" style={{ gap: "1.2cqw" }}>
              <Tick size={2.6} />
              <T s={1.9} weight="semibold">Condition Report</T>
            </div>
            <div style={{ marginTop: "1.4cqw" }}>
              <Progress value={100} at={0.6} dur={0.8} h={0.8} />
            </div>
          </div>
          <span className="flex items-center justify-center rounded-[1.2cqw] bg-ink font-semibold text-paper" style={{ marginTop: "2.2cqw", padding: "1.6cqw", fontSize: "2cqw" }}>
            Saved
          </span>
        </Card>
      </Layer>

      <Layer x={18} b={4} at={1.9} enter="fade" z={3}>
        <span className="s-toast s-in inline-block" style={at(1.9)}>
          <Chip icon={Bell} tone="violet">
            Certificate added · just now
          </Chip>
        </span>
      </Layer>
    </Scene>
  );
}
