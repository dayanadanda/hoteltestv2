import { NextResponse } from "next/server";
import OpenAI from "openai";
import { Resend } from "resend";

/** @see https://resend.com/docs/send-with-vercel-functions */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface GuestsPayload {
  adults: number;
  children: number;
  rooms: number;
}

interface SendConfirmationRequestBody {
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guests: GuestsPayload;
  userName: string;
  email: string;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toSafeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value;
}

function validatePayload(payload: unknown): { valid: true; data: SendConfirmationRequestBody } | { valid: false; message: string } {
  if (!payload || typeof payload !== "object") {
    return { valid: false, message: "Invalid request body." };
  }

  const maybe = payload as Partial<SendConfirmationRequestBody>;
  const adults = toSafeInt(maybe.guests?.adults);
  const children = toSafeInt(maybe.guests?.children);
  const rooms = toSafeInt(maybe.guests?.rooms);

  if (
    typeof maybe.hotelName !== "string" ||
    typeof maybe.checkIn !== "string" ||
    typeof maybe.checkOut !== "string" ||
    typeof maybe.userName !== "string" ||
    typeof maybe.email !== "string" ||
    adults === null ||
    children === null ||
    rooms === null
  ) {
    return { valid: false, message: "Missing or invalid required fields." };
  }

  if (!maybe.hotelName.trim() || !maybe.userName.trim()) {
    return { valid: false, message: "Hotel name and user name are required." };
  }
  if (!isValidEmail(maybe.email.trim())) {
    return { valid: false, message: "A valid email address is required." };
  }
  if (!isValidDateString(maybe.checkIn) || !isValidDateString(maybe.checkOut)) {
    return { valid: false, message: "Dates must be in YYYY-MM-DD format." };
  }
  if (adults < 1 || children < 0 || rooms < 1) {
    return { valid: false, message: "Guest counts are invalid." };
  }

  return {
    valid: true,
    data: {
      hotelName: maybe.hotelName.trim(),
      checkIn: maybe.checkIn,
      checkOut: maybe.checkOut,
      guests: { adults, children, rooms },
      userName: maybe.userName.trim(),
      email: maybe.email.trim(),
    },
  };
}

function buildModernEmailHtml(params: {
  userName: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
  aiMessage: string;
}): string {
  const safeAiMessage = escapeHtml(params.aiMessage).replace(/\n/g, "<br />");

  return `
  <div style="margin:0;padding:24px;background:#f3f4f6;font-family:Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr>
        <td style="padding:28px 28px 18px;background:linear-gradient(120deg,#2563eb,#1d4ed8);color:#ffffff;">
          <h1 style="margin:0;font-size:28px;line-height:1.2;">Booking Confirmed</h1>
          <p style="margin:10px 0 0;font-size:15px;opacity:0.95;">Your reservation is set. We look forward to welcoming you.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px 10px;">
          <p style="margin:0 0 14px;font-size:16px;line-height:1.6;">Hi ${escapeHtml(params.userName)},</p>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#374151;">${safeAiMessage}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 28px 0;">
          <h2 style="margin:0 0 10px;font-size:16px;color:#111827;">Hotel</h2>
          <div style="padding:14px;border:1px solid #e5e7eb;border-radius:10px;background:#fafafa;font-size:15px;">
            <strong>${escapeHtml(params.hotelName)}</strong>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 0;">
          <h2 style="margin:0 0 10px;font-size:16px;color:#111827;">Dates</h2>
          <div style="padding:14px;border:1px solid #e5e7eb;border-radius:10px;background:#fafafa;font-size:15px;line-height:1.8;">
            <div><strong>Check-in:</strong> ${escapeHtml(params.checkIn)}</div>
            <div><strong>Check-out:</strong> ${escapeHtml(params.checkOut)}</div>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 0;">
          <h2 style="margin:0 0 10px;font-size:16px;color:#111827;">Guests</h2>
          <div style="padding:14px;border:1px solid #e5e7eb;border-radius:10px;background:#fafafa;font-size:15px;line-height:1.8;">
            <div><strong>Adults:</strong> ${params.adults}</div>
            <div><strong>Children:</strong> ${params.children}</div>
            <div><strong>Rooms:</strong> ${params.rooms}</div>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px 28px;">
          <p style="margin:0;font-size:14px;line-height:1.7;color:#6b7280;">
            If you need any changes to your reservation, just reply to this email and our team will help.
          </p>
        </td>
      </tr>
    </table>
  </div>`;
}

export async function POST(request: Request): Promise<Response> {
  const openAiApiKey = process.env.OPENAI_API_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;
  const resendFromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "Hotel Booking <onboarding@resend.dev>";

  if (!openAiApiKey || !resendApiKey) {
    return NextResponse.json(
      { success: false, error: "Server configuration is incomplete." },
      { status: 500 }
    );
  }

  try {
    const payload: unknown = await request.json();
    const validated = validatePayload(payload);

    if (!validated.valid) {
      return NextResponse.json({ success: false, error: validated.message }, { status: 400 });
    }

    const { hotelName, checkIn, checkOut, guests, userName, email } = validated.data;

    const openai = new OpenAI({ apiKey: openAiApiKey });
    const resend = new Resend(resendApiKey);

    const prompt = `Write a warm, friendly, and professional hotel booking confirmation email.
Include:
- guest name
- hotel name
- check-in and check-out dates
- number of adults, children, and rooms
- tone: welcoming and professional

Guest name: ${userName}
Hotel name: ${hotelName}
Check-in: ${checkIn}
Check-out: ${checkOut}
Adults: ${guests.adults}
Children: ${guests.children}
Rooms: ${guests.rooms}

Keep it concise (120-180 words), plain text only.`;

    let aiMessage: string;
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content:
              "You write polished transactional hotel emails. Be concise, welcoming, and professional.",
          },
          { role: "user", content: prompt },
        ],
      });
      aiMessage =
        completion.choices[0]?.message?.content?.trim() ??
        `Thanks for choosing ${hotelName}. Your stay is confirmed from ${checkIn} to ${checkOut}.`;
    } catch (openAiErr) {
      console.error("OpenAI failed, using fallback", openAiErr);
      aiMessage = `Thanks for choosing ${hotelName}. Your stay is confirmed from ${checkIn} to ${checkOut}. We look forward to welcoming you, ${userName}.`;
    }

    const html = buildModernEmailHtml({
      userName,
      hotelName,
      checkIn,
      checkOut,
      adults: guests.adults,
      children: guests.children,
      rooms: guests.rooms,
      aiMessage,
    });

    const { data: sendData, error: sendError } = await resend.emails.send({
      from: resendFromEmail,
      to: [email],
      subject: `Booking confirmed - ${hotelName}`,
      html,
    });

    if (sendError) {
      console.error("Resend error:", sendError);
      return NextResponse.json(
        { success: false, error: sendError.message ?? "Email send failed." },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, id: sendData?.id ?? null });
  } catch (error) {
    console.error("Failed to send confirmation email", error);
    return NextResponse.json(
      { success: false, error: "Failed to send confirmation email." },
      { status: 500 }
    );
  }
}
