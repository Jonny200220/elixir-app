import { describe, expect, it, vi } from "vitest"
import { bookingEmailFromAppointment, sendBookingConfirmationEmail } from "./booking-email"
import { makeAppointment } from "@/lib/domain/test-fixtures"

const booking = {
  id: "apt-123", folio: "EM-0123", to: "client@example.com", name: "Lucía",
  serviceNames: ["Glow de Miin", "Hydra Luxe"],
  start: "2026-12-09T17:00:00.000Z", end: "2026-12-09T19:15:00.000Z",
  modality: "studio" as const,
}

describe("Resend booking confirmation", () => {
  it("uses the persisted recipient on an idempotent booking retry", () => {
    const appointment = makeAppointment({
      reminders: { whatsapp: true, email: true, hoursBefore: 24, emailTo: "persisted@example.com" },
    })
    expect(bookingEmailFromAppointment(appointment, "America/Mexico_City")?.to).toBe("persisted@example.com")
  })

  it("sends one transactional email with an appointment-scoped idempotency key", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch
    expect(await sendBookingConfirmationEmail(booking, { apiKey: "test-key", from: "Studio <bookings@example.com>", fetcher })).toBe("sent")
    const [url, init] = vi.mocked(fetcher).mock.calls[0]
    expect(url).toBe("https://api.resend.com/emails")
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(init?.headers).toMatchObject({ "Idempotency-Key": "booking-confirmation/apt-123" })
    expect(JSON.parse(String(init?.body))).toMatchObject({ to: ["client@example.com"], subject: "Solicitud de reserva EM-0123" })
    expect(JSON.parse(String(init?.body)).text).toContain("Glow de Miin, Hydra Luxe")
  })

  it("does not send without a verified sender configuration", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch
    expect(await sendBookingConfirmationEmail(booking, { apiKey: "", from: "", fetcher })).toBe("skipped")
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("surfaces a provider rejection so the caller can log it without undoing the booking", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 403 }) as unknown as typeof fetch
    await expect(sendBookingConfirmationEmail(booking, { apiKey: "test-key", from: "Studio <bookings@example.com>", fetcher })).rejects.toThrow("403")
  })
})
