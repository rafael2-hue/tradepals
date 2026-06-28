import { getAuthContext } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import Page from "@/components/dashboard/Page";
import ProjectsTable from "@/components/dashboard/ProjectsTable";
import ProjectsCreate from "@/components/dashboard/ProjectsCreate";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  const rows = await listProjects(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Projects" }]}
      title="Projects"
      actions={<ProjectsCreate />}
    >
      <ProjectsTable rows={rows} />
    </Page>
  );
}
