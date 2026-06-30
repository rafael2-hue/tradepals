import { getAuthContext } from "@/lib/auth";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { getInvoicePdfDataForJob } from "@/lib/invoice-pdf-server";

export const dynamic = "force-dynamic";

// WEB-290 — view/download the branded invoice PDF in-app. Same generator as the email
// attachment, so what the customer receives matches what the electrician downloads.
// RLS scopes the underlying job read to the caller's account.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await getAuthContext();
  if (!ctx) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const data = await getInvoicePdfDataForJob(id);
  if (!data) return new Response("Invoice not found", { status: 404 });

  const buf = await renderInvoicePdf(data);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${(data.invoiceNumber || "invoice").replace(/[^A-Za-z0-9._-]/g, "_")}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
