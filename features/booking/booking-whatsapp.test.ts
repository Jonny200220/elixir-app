import { describe, expect, it, vi } from "vitest"
import { makeAppointment } from "@/lib/domain/test-fixtures"
import { bookingWhatsappFromAppointment, sendSandboxBookingWhatsapp } from "./booking-whatsapp"

const booking = {
  id: "apt-123", to: "+522221234567", start: "2026-12-09T17:00:00.000Z",
  timeZone: "America/Mexico_City",
}

const config = {
  accountSid: "AC123", apiKey: "SK123", apiSecret: "secret", contentSid: "HX123",
}

describe("Twilio WhatsApp Sandbox booking notification", () => {
  it("uses the saved appointment phone and converts a Mexican local number to E.164", () => {
    const appointment = makeAppointment({
      reminders: { whatsapp: true, email: false, hoursBefore: 24, phoneTo: "222 123 4567" },
    })
    expect(bookingWhatsappFromAppointment(appointment, "America/Mexico_City")?.to).toBe("+522221234567")
  })

  it("sends the sandbox's approved template with date and time variables", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch
    expect(await sendSandboxBookingWhatsapp(booking, { ...config, fetcher })).toBe("sent")
    const [url, init] = vi.mocked(fetcher).mock.calls[0]
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json")
    expect(init?.headers).toMatchObject({ Authorization: `Basic ${Buffer.from("SK123:secret").toString("base64")}` })
    const body = new URLSearchParams(String(init?.body))
    expect(body.get("From")).toBe("whatsapp:+14155238886")
    expect(body.get("To")).toBe("whatsapp:+522221234567")
    expect(body.get("ContentSid")).toBe("HX123")
    expect(JSON.parse(body.get("ContentVariables") ?? "")).toEqual({ "1": expect.any(String), "2": expect.any(String) })
  })

  it("skips absent credentials or template and rejects invalid phone numbers", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch
    expect(await sendSandboxBookingWhatsapp(booking, { ...config, contentSid: "", fetcher })).toBe("skipped")
    expect(bookingWhatsappFromAppointment(makeAppointment({ reminders: { whatsapp: true, email: false, hoursBefore: 24, phoneTo: "123" } }), "America/Mexico_City")).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("surfaces provider rejection so it cannot undo the saved booking", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 400 }) as unknown as typeof fetch
    await expect(sendSandboxBookingWhatsapp(booking, { ...config, fetcher })).rejects.toThrow("400")
  })
})
