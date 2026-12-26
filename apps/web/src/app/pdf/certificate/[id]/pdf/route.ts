import { NextResponse, type NextRequest } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { readSubscription, SUBSCRIBE_PATH } from "@/lib/subscription";
import { certDisplayName, type CertType } from "@/lib/certificates-types";

/**
 * WEB-434 — genuine `application/pdf` download for a certificate.
 *
 * The old Download opened the HTML page `/pdf/certificate/[id]`, whose only route to a
 * file was a "Print / Save as PDF" button (re-triggered the OS print dialog). This route
 * returns a REAL `application/pdf` so the browser's native viewer opens it (its own
 * download button, no print screen).
 *
 * How: headless Chromium (`puppeteer-core` + `@sparticuz/chromium` on Vercel serverless;
 * the locally-installed Chrome in dev) navigates to that SAME `/pdf/certificate/[id]`
 * page — the exact `CertForm` template the user sees on screen — with the caller's auth
 * cookies forwarded, and prints it. `page.pdf()` emulates `@media print`, so the existing
 * per-type print CSS (WEB-433: reveal `.cert-print-doc`, one A4 `<FormSheet>` per page,
 * hide the PrintControls bar) produces a pixel-identical MULTI-PAGE PDF — no parallel
 * renderer, no schema fork.
 *
 * Node runtime + force-dynamic: Chromium is a native binary (never Edge), and the output
 * is per-user/per-cert.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CERT_TYPES: CertType[] = [
  "eicr",
  "eic",
  "meiwc",
  "pat",
  "fire_alarm",
  "emergency_lighting",
  "ev_charger",
  "solar_pv",
  "battery_storage",
  "dno_notification",
];
function typeOf(t: unknown): CertType {
  return (CERT_TYPES as string[]).includes(t as string) ? (t as CertType) : "eicr";
}

/** Local dev runs macOS Chrome; Vercel/Lambda runs the bundled @sparticuz/chromium. */
function isServerless(): boolean {
  return Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
}

const LOCAL_CHROME =
  process.env.LOCAL_CHROME_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Resolve the browser executable + launch flags for the current environment. */
async function launchBrowser() {
  const puppeteer = (await import("puppeteer-core")).default;
  if (isServerless()) {
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }
  return puppeteer.launch({
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
    executablePath: LOCAL_CHROME,
    headless: true,
  });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { ctx } = await getAuthContext();
  if (!ctx) return NextResponse.redirect(new URL("/login", request.url));

  // Confirm the caller owns this cert + grab the fields for the download filename (WEB-435).
  const supabase = await createClient();
  // Exports are outside /dashboard, so the proxy's paywall doesn't reach them.
  if (!(await readSubscription(supabase)).hasAccess) return NextResponse.redirect(new URL(SUBSCRIBE_PATH, request.url));
  const { data } = await supabase
    .from("eicr_certificates")
    .select("certificate_type, certificate_number")
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!data) return new NextResponse("Certificate not found.", { status: 404 });
  const row = data as { certificate_type: string | null; certificate_number: string | null };
  const displayName = certDisplayName(row.certificate_number, typeOf(row.certificate_type));

  // Same-origin URL of the on-screen certificate page (NOT this route — no recursion).
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  const origin = host ? `${proto}://${host}` : request.nextUrl.origin;
  const pageUrl = `${origin}/pdf/certificate/${id}`;

  // Forward the caller's session cookies so the page renders authenticated as them.
  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const eq = c.indexOf("=");
      return { name: c.slice(0, eq), value: c.slice(eq + 1), url: origin };
    })
    .filter((c) => c.name);

  let browser: Awaited<ReturnType<typeof launchBrowser>> | null = null;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();
    if (cookies.length) await page.setCookie(...cookies);
    await page.goto(pageUrl, { waitUntil: "networkidle0", timeout: 45_000 });
    // NB: do NOT set `format` — it overrides `preferCSSPageSize`, forcing every page to
    // A4 portrait and ignoring the named `@page` sizes. With `preferCSSPageSize: true`
    // and no `format`, Chrome honours the CSS `@page` rules: form pages A4 portrait,
    // `.schedule-page` sheets A4 landscape (WEB-443).
    const pdf = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    });

    const asciiName = displayName.replace(/[^\x20-\x7E]/g, "-");
    const encoded = encodeURIComponent(displayName);
    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${asciiName}.pdf"; filename*=UTF-8''${encoded}.pdf`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[cert-pdf] render failed", err);
    return new NextResponse("Could not generate the PDF. Please try again.", { status: 500 });
  } finally {
    if (browser) await browser.close();
  }
}
