import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://rlvypiebdocvcqitdcmf.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const NOTIFY_EMAIL = "rafael.jvj22@gmail.com";
const FROM_EMAIL = "TradePals <info@cearth.co>";

interface WaitlistEntry {
  email: string;
  trade: string;
  created_at?: string;
  ip: string | null;
}

async function supabaseQuery(path: string, options: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      "apikey": SUPABASE_ANON_KEY,
      "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      "Prefer": options.method === "POST" ? "return=representation" : "return=minimal",
      ...options.headers,
    },
  });
  return res;
}

async function sendConfirmationEmail(email: string) {
  if (!resend) return;
  await resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "You're on the TradePals waitlist",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 40px 20px;">
        <div style="margin-bottom: 32px;">
          <strong style="font-size: 20px; color: #111827;">TradePals</strong>
        </div>
        <p style="font-size: 16px; color: #111827; line-height: 1.6; margin: 0 0 16px;">
          Thanks for joining the waitlist. You're in.
        </p>
        <p style="font-size: 15px; color: #4b5563; line-height: 1.6; margin: 0 0 16px;">
          We're building TradePals for electricians like you who are tired of wasting time on quotes that go nowhere. When the app is ready, we'll send you an email with a QR code and download link so you can get set up straight away.
        </p>
        <p style="font-size: 15px; color: #4b5563; line-height: 1.6; margin: 0 0 16px;">
          In the meantime, if you have any questions or want to share feedback, just reply to this email.
        </p>
        <p style="font-size: 15px; color: #4b5563; line-height: 1.6; margin: 0;">
          Cheers,<br/>
          Rafael<br/>
          <span style="color: #9ca3af;">Co-Founder, TradePals</span>
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0 16px;" />
        <p style="font-size: 12px; color: #9ca3af; margin: 0;">
          TradePals · Built in the UK
        </p>
      </div>
    `,
  });
}

async function sendNotificationEmail(customerEmail: string, waitlistCount: number) {
  if (!resend) return;
  await resend.emails.send({
    from: FROM_EMAIL,
    to: NOTIFY_EMAIL,
    subject: `New waitlist signup: ${customerEmail}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 40px 20px;">
        <div style="margin-bottom: 32px;">
          <strong style="font-size: 20px; color: #111827;">New Waitlist Signup</strong>
        </div>
        <table style="font-size: 15px; color: #374151; line-height: 1.8; border-collapse: collapse;">
          <tr>
            <td style="padding-right: 16px; color: #9ca3af;">Email</td>
            <td><strong>${customerEmail}</strong></td>
          </tr>
          <tr>
            <td style="padding-right: 16px; color: #9ca3af;">Total on waitlist</td>
            <td><strong>${waitlistCount}</strong></td>
          </tr>
          <tr>
            <td style="padding-right: 16px; color: #9ca3af;">Time</td>
            <td>${new Date().toLocaleString("en-GB", { timeZone: "Europe/London" })}</td>
          </tr>
        </table>
      </div>
    `,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, trade } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if already on the waitlist
    const checkRes = await supabaseQuery(
      `waitlist?email=eq.${encodeURIComponent(normalizedEmail)}&select=email`
    );
    const existing = await checkRes.json();
    if (Array.isArray(existing) && existing.length > 0) {
      return NextResponse.json(
        { message: "Already on the waitlist" },
        { status: 200 }
      );
    }

    // Insert new entry
    const entry: WaitlistEntry = {
      email: normalizedEmail,
      trade: trade || "",
      ip: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip"),
    };

    const insertRes = await supabaseQuery("waitlist", {
      method: "POST",
      body: JSON.stringify(entry),
    });

    if (!insertRes.ok) {
      const errBody = await insertRes.text();
      console.error("Supabase insert failed:", insertRes.status, errBody);
      return NextResponse.json(
        { error: "Something went wrong" },
        { status: 500 }
      );
    }

    // Get total count for notification
    const countRes = await supabaseQuery("waitlist?select=email", { method: "HEAD" });
    const contentRange = countRes.headers.get("content-range");
    const totalCount = contentRange ? parseInt(contentRange.split("/")[1] || "0") : 0;

    // Send emails in the background
    Promise.all([
      sendConfirmationEmail(normalizedEmail),
      sendNotificationEmail(normalizedEmail, totalCount || 1),
    ]).catch((err) => console.error("Email send failed:", err));

    return NextResponse.json(
      { message: "Successfully joined the waitlist" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Waitlist API error:", err);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const countRes = await supabaseQuery("waitlist?select=email", {
      headers: { "Prefer": "count=exact" },
    });
    const contentRange = countRes.headers.get("content-range");
    const count = contentRange ? parseInt(contentRange.split("/")[1] || "0") : 0;
    return NextResponse.json({ count });
  } catch {
    return NextResponse.json({ count: 0 });
  }
}
