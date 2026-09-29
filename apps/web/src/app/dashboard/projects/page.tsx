import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import Page from "@/components/dashboard/Page";
import ProjectsTable from "@/components/dashboard/ProjectsTable";
import ProjectsToolbar from "@/components/dashboard/ProjectsToolbar";
import ProjectsCreate from "@/components/dashboard/ProjectsCreate";
import UseTemplateButton from "@/components/dashboard/UseTemplateButton";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  await requireTabAccess("/dashboard/projects"); // WEB-413 — owner/admin-only
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const rows = await listProjects(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Projects" }]}
      title="Projects"
      actions={
        <>
          <ProjectsToolbar />
          <UseTemplateButton />
          <ProjectsCreate />
        </>
      }
    >
      <RealtimeRefresh subs={[{ table: "projects" }, { table: "project_members" }]} />
      <ProjectsTable rows={rows} />
    </Page>
  );
}
