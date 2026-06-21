import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default function ProjectsPage() {
  return (
    <Page breadcrumb={[{ label: "Workspace" }, { label: "Projects" }]} title="Projects">
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-line text-center">
        <p className="text-[15px] font-medium text-ink">Coming soon</p>
        <p className="mt-1 max-w-sm text-[13px] text-faint">
          Multi-party projects — staff + external contractors, linked jobs and a shared snaglist (WEB-98).
        </p>
      </div>
    </Page>
  );
}
