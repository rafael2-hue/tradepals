import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { isFounder } from "@/lib/founder";
import {
  EMAIL_TEMPLATES,
  PENDING_TEMPLATES,
  type EmailTemplate,
} from "@/lib/email/templates";
import { EMAIL_SURFACES } from "@/lib/email/shared";
import Page from "@/components/dashboard/Page";
import EmailPreviewHarness, {
  type HarnessTemplate,
} from "@/components/dashboard/EmailPreviewHarness";

export const dynamic = "force-dynamic";

/**
 * Founder-only email QA harness (WEB-358). Preview every transactional template
 * with sample data — web + mobile variant side by side — and send a test to
 * yourself before a real firm's customers ever see it. Not in the nav; a 404 for
 * anyone who isn't a founder, so there's no prod surface for real accounts.
 */
export default async function DevEmailsPage() {
  const { user } = await getAuthContext();
  if (!isFounder(user?.email)) notFound();

  // Render each template for both surfaces on the server; the client only ever
  // receives HTML strings (nothing importable that could leak the builders).
  const templates: HarnessTemplate[] = EMAIL_TEMPLATES.map((t: EmailTemplate) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    category: t.category,
    source: t.source,
    sample: t.sample,
    variants: Object.fromEntries(
      EMAIL_SURFACES.map((s) => [s, t.render(s)]),
    ) as HarnessTemplate["variants"],
  }));

  return (
    <Page
      breadcrumb={[{ label: "Dev" }, { label: "Email templates" }]}
      title="Email templates"
    >
      <EmailPreviewHarness templates={templates} pending={PENDING_TEMPLATES} />
    </Page>
  );
}
