import Scene from "@/components/marketing/scenes/Scene";
import { Avatar, Backdrop, Bar, Card, Chip, Dot, Glyph, Layer, Row, Tick, type Hue } from "@/components/marketing/scenes/kit";
import { Briefcase, FileText, Folder, Image as ImageIcon, Receipt, ShieldCheck, Tag, Users } from "@/lib/icons";

/**
 * Pictures for the first-visit intros (FeatureIntro.tsx) of the areas the marketing
 * scenes don't cover. Same kit and rules as components/marketing/scenes: simplified
 * UI, one readable phrase, a soft colour shape behind. No people's photos.
 */

/** A project: a rewire in stages, the crew on it. */
export function ProjectStagesScene() {
  const stages: [string, "done" | "now" | "next"][] = [
    ["First fix", "done"],
    ["Second fix", "now"],
    ["Test and certify", "next"],
  ];
  return (
    <Scene label="A rewire project split into stages, with three people working on it" autoplay>
      <Backdrop hue="amber" x={44} y={0} w={54} h={74} round="full" float={2} />
      <Layer x={6} y={10} w={64} at={0} z={1}>
        <Card lift>
          <div style={{ padding: "3.4cqw 3.6cqw" }}>
            <p className="font-semibold text-ink" style={{ fontSize: "3cqw" }}>Rewire, 3-bed semi</p>
            <Bar w={22} h={1.1} tone="line" className="mt-[1.4cqw]" />
          </div>
          {stages.map(([name, state], i) => (
            <Row key={name}>
              {state === "done" ? <Tick /> : state === "now" ? <Dot hue="amber" live size={2.2} /> : <Dot hue="violet" size={2.2} />}
              <span className="text-ink" style={{ fontSize: "2.4cqw", fontWeight: i === 1 ? 600 : 450 }}>{name}</span>
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={54} y={64} at={0.5} enter="pop" z={2}>
        <div className="flex" style={{ gap: "0" }}>
          <Avatar initials="DH" tone="violet" size={7} className="ring-[0.5cqw] ring-paper" />
          <Avatar initials="SH" tone="green" size={7} className="-ml-[2cqw] ring-[0.5cqw] ring-paper" />
          <Avatar initials="PP" tone="coral" size={7} className="-ml-[2cqw] ring-[0.5cqw] ring-paper" />
        </div>
      </Layer>
      <Layer x={56} y={82} at={0.7} enter="pop" z={2}>
        <Chip icon={Users} tone="amber">Everyone on one plan</Chip>
      </Layer>
    </Scene>
  );
}

/** A customer: who they are, their tag, their history. */
export function CustomerCardScene() {
  const rows: [typeof Briefcase, string, string][] = [
    [Briefcase, "Jobs", "9"],
    [ShieldCheck, "Certificates", "6"],
    [Receipt, "Spent", "£4,320"],
  ];
  return (
    <Scene label="A landlord's customer record with their jobs, certificates and what they've spent" autoplay>
      <Backdrop hue="violet" x={0} y={8} w={58} h={84} round="full" float={2} />
      <Layer x={18} y={8} w={64} at={0} z={1}>
        <Card lift>
          <div className="flex items-center" style={{ gap: "2.4cqw", padding: "3.6cqw" }}>
            <Avatar initials="MB" tone="violet" size={8} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink" style={{ fontSize: "3cqw" }}>Marcus Bell</p>
              <Bar w={20} h={1.1} tone="line" className="mt-[1.2cqw]" />
            </div>
          </div>
          {rows.map(([Icon, label, value]) => (
            <Row key={label}>
              <Glyph icon={Icon} size={4.6} />
              <span className="flex-1 text-muted" style={{ fontSize: "2.3cqw" }}>{label}</span>
              <span className="font-semibold text-ink" style={{ fontSize: "2.4cqw" }}>{value}</span>
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={64} y={4} at={0.5} enter="pop" z={2}>
        <Chip icon={Tag} tone="violet">Landlord</Chip>
      </Layer>
    </Scene>
  );
}

/** The paperwork, filed by job. */
export function DocumentsFiledScene() {
  const files: [typeof FileText, Hue, string][] = [
    [ShieldCheck, "green", "EICR, 2 Crescent Ct"],
    [Receipt, "amber", "Invoice 1042"],
    [ImageIcon, "coral", "Board photos"],
    [FileText, "violet", "Quote, rewire"],
  ];
  return (
    <Scene label="Certificates, invoices, photos and quotes filed in a job's folder" autoplay>
      <Backdrop hue="green" x={40} y={0} w={58} h={70} float={2} />
      <Layer x={8} y={9} w={62} at={0} z={1}>
        <Card lift>
          <div className="flex items-center" style={{ gap: "2cqw", padding: "3.2cqw 3.6cqw" }}>
            <Glyph icon={Folder} size={5} />
            <p className="font-semibold text-ink" style={{ fontSize: "2.8cqw" }}>EICR for a 6-flat HMO</p>
          </div>
          {files.map(([Icon, hue, name]) => (
            <Row key={name}>
              <Glyph icon={Icon} hue={hue} size={4.6} />
              <span className="flex-1 text-ink" style={{ fontSize: "2.3cqw" }}>{name}</span>
              <Bar w={6} h={1} tone="line" />
            </Row>
          ))}
        </Card>
      </Layer>
      <Layer x={58} y={78} at={0.6} enter="pop" z={2}>
        <Chip icon={Folder} tone="green">Filed by job</Chip>
      </Layer>
    </Scene>
  );
}
