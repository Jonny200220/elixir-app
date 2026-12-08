import type { Appointment } from "@/types/domain"
import { NOTIFICATION_TIMEOUT_MS } from "./booking-email"

export interface SandboxBookingWhatsapp {
  id: string
  to: string
  start: string
  timeZone: string
}

interface SandboxTransport {
  accountSid?: string
  apiKey?: string
  apiSecret?: string
  contentSid?: string
  fetcher?: typeof fetch
}

function mexicanOrInternationalPhone(phone: string): string | null {
  const compact = phone.replace(/[\s().-]/g, "")
  const international = /^\+[1-9]\d{7,14}$/.test(compact)
    ? compact
    : /^\d{10}$/.test(compact) ? `+52${compact}` : null
  return international
}

/** A retry must use the phone saved with the appointment, not the request body. */
export function bookingWhatsappFromAppointment(appointment: Appointment, timeZone: string): SandboxBookingWhatsapp | null {
  if (!appointment.reminders.whatsapp || !appointment.reminders.phoneTo) return null
  const to = mexicanOrInternationalPhone(appointment.reminders.phoneTo)
  if (!to) return null
  return { id: appointment.id, to, start: appointment.start, timeZone }
}

/** Sandbox only: recipients must join it and the Content SID must be one of its approved templates. */
export async function sendSandboxBookingWhatsapp(
  booking: SandboxBookingWhatsapp,
  transport: SandboxTransport = {},
): Promise<"sent" | "skipped"> {
  const accountSid = transport.accountSid ?? process.env.TWILIO_ACCOUNT_SID
  const apiKey = transport.apiKey ?? process.env.TWILIO_API_KEY
  const apiSecret = transport.apiSecret ?? process.env.TWILIO_API_SECRET
  const contentSid = transport.contentSid ?? process.env.TWILIO_WHATSAPP_CONTENT_SID
  if (!accountSid || !apiKey || !apiSecret || !contentSid) return "skipped"

  const start = new Date(booking.start)
  const date = new Intl.DateTimeFormat("es-MX", { timeZone: booking.timeZone, dateStyle: "long" }).format(start)
  const time = new Intl.DateTimeFormat("es-MX", { timeZone: booking.timeZone, timeStyle: "short" }).format(start)
  const body = new URLSearchParams({
    From: "whatsapp:+14155238886",
    To: `whatsapp:${booking.to}`,
    ContentSid: contentSid,
    ContentVariables: JSON.stringify({ "1": date, "2": time }),
  })
  const response = await (transport.fetcher ?? fetch)(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(NOTIFICATION_TIMEOUT_MS),
    },
  )
  if (!response.ok) throw new Error(`Twilio rejected sandbox WhatsApp message (${response.status}).`)
  return "sent"
}
