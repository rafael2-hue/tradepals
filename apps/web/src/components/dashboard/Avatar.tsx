/**
 * Reusable staff/person avatar (WEB-142). A neutral circle showing the profile
 * photo when available, else initials; a dashed circle when unassigned. Hover
 * shows the name. Used everywhere an assignee/person appears (tables, record
 * panel, schedule, team). Photos arrive with the team data (SPT-387); until then
 * it renders initials.
 */
const SIZE: Record<string, string> = {
  xs: "h-5 w-5 text-[9px]",
  sm: "h-6 w-6 text-[10px]",
  md: "h-8 w-8 text-[12px]",
};

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase() || "?";
}

export default function Avatar({
  name,
  src,
  size = "sm",
  className = "",
}: {
  name?: string | null;
  src?: string | null;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const label = (name ?? "").trim();
  const dim = SIZE[size];

  if (!label || label === "—" || /unassigned/i.test(label)) {
    return (
      <span
        className={`${dim} shrink-0 rounded-full border border-dashed border-line ${className}`}
        title="Unassigned"
        aria-label="Unassigned"
      />
    );
  }

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={label}
        title={label}
        className={`${dim} shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      title={label}
      aria-label={label}
      className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-line font-semibold text-muted ${className}`}
    >
      {initials(label)}
    </span>
  );
}
