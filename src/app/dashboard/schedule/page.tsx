import { getAuthContext } from "@/lib/auth";
import { listJobs, listStaff } from "@/lib/jobs";
import { listProjects } from "@/lib/projects";
import { listCertReinspections } from "@/lib/certificates";
import { createClient } from "@/lib/supabase/server";
import Page from "@/components/dashboard/Page";
import ScheduleView from "@/components/dashboard/ScheduleView";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // All staff (WEB-201): listJobs scopes to owned/assigned, so an employee only gets
  // their own jobs; admins get everyone + a per-engineer filter (staff is [] for non-admins).
  const supabase = await createClient();
  const [jobs, staff, projects, reinspections, tokenRow] = await Promise.all([
    listJobs(ctx),
    listStaff(ctx),
    // Non-job calendar markers (WEB-354): project deadlines + cert re-inspection dates.
    listProjects(ctx),
    listCertReinspections(ctx),
    // Personal-calendar feed token (WEB-202) — null until migration 066 is applied.
    supabase.from("electricians").select("calendar_token").eq("id", ctx.userId).maybeSingle(),
  ]);
  const feedToken = (tokenRow.data?.calendar_token as string | undefined) ?? null;
  const todayISO = new Date().toISOString().slice(0, 10);

  // Project deadlines (WEB-354) — only projects with a due date, and not completed/archived.
  const projectDeadlines = projects
    .filter((p) => p.dueOn && p.status !== "completed" && p.status !== "archived")
    .map((p) => ({ id: p.id, name: p.name, dueOn: p.dueOn as string }));

  // Schedule is a TOP-LEVEL nav item (above Workspace, WEB-129) — single crumb,
  // not nested under Workspace (WEB-463).
  return (
    <Page breadcrumb={[{ label: "Schedule" }]} title="Schedule" scroll={false}>
      <RealtimeRefresh subs={[{ table: "jobs" }]} />
      <ScheduleView
        jobs={jobs}
        staff={staff}
        todayISO={todayISO}
        feedToken={feedToken}
        projectDeadlines={projectDeadlines}
        certReinspections={reinspections}
      />
    </Page>
  );
}
