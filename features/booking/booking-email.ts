import type { Appointment, AppointmentModality } from "@/types/domain"

/** The visitor waits for notifications after booking; a hung provider must not hang the page. */
export const NOTIFICATION_TIMEOUT_MS = 5000

export interface BookingEmail {
  id: string
  folio: string
  to: string
  name?: string
  serviceNames: string[]
  start: string
  end: string
  modality: AppointmentModality
  timeZone?: string
}

interface EmailTransport {
  apiKey?: string
  from?: string
  fetcher?: typeof fetch
}

/** Derive the destination only from the saved appointment, never from a retry request. */
export function bookingEmailFromAppointment(appointment: Appointment, timeZone: string): BookingEmail | null {
  const to = appointment.reminders.emailTo
  if (!to) return null
  return {
    id: appointment.id,
    folio: appointment.folio,
    to,
    serviceNames: appointment.pricing.services?.map((service) => service.name) ?? [appointment.pricing.serviceName],
    start: appointment.start,
    end: appointment.end,
    modality: appointment.modality,
    timeZone,
  }
}

/** Send only after persistence succeeds. Missing configuration never prevents a booking. */
export async function sendBookingConfirmationEmail(
  booking: BookingEmail,
  transport: EmailTransport = {},
): Promise<"sent" | "skipped"> {
  const apiKey = transport.apiKey ?? process.env.RESEND_API_KEY
  const from = transport.from ?? process.env.RESEND_FROM_EMAIL
  if (!booking.to || !apiKey || !from) return "skipped"

  const date = new Intl.DateTimeFormat("es-MX", {
    timeZone: booking.timeZone ?? "America/Mexico_City",
    dateStyle: "full", timeStyle: "short",
  }).format(new Date(booking.start))
  const endTime = new Intl.DateTimeFormat("es-MX", {
    timeZone: booking.timeZone ?? "America/Mexico_City",
    timeStyle: "short",
  }).format(new Date(booking.end))
  const text = [
    booking.name ? `Hola ${booking.name},` : "Hola,",
    "Recibimos tu solicitud de reserva. Queda pendiente de confirmación por el estudio.",
    `Folio: ${booking.folio}`,
    `Rituales: ${booking.serviceNames.join(", ")}`,
    `Fecha y hora: ${date} a ${endTime}`,
    `Modalidad: ${booking.modality === "home" ? "A domicilio" : "En estudio"}`,
    "No se realizó ningún cobro en línea.",
  ].join("\n\n")

  const response = await (transport.fetcher ?? fetch)("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `booking-confirmation/${booking.id}`,
    },
    body: JSON.stringify({
      from,
      to: [booking.to],
      subject: `Solicitud de reserva ${booking.folio}`,
      text,
    }),
    signal: AbortSignal.timeout(NOTIFICATION_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`Resend rejected booking email (${response.status}).`)
  return "sent"
}
