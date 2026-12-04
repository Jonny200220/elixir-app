import { describe, expect, it } from "vitest"
import { createAppointmentIn, DomainError, updateAppointmentIn } from "@/mocks/repositories/appointment-ops"
import { createSeed } from "@/mocks/seed"
import { buildPublicBookingInput, type PublicBookingRequest } from "./public-booking"

const now = new Date("2026-12-07T15:00:00Z")
const seed = createSeed(now)
const catalog = { settings: seed.settings, services: seed.services, professionals: seed.professionals }

function request(overrides: Partial<PublicBookingRequest> = {}): PublicBookingRequest {
  return {
    serviceId: "svc-glow-de-miin",
    variantId: null,
    modality: "studio",
    professionalId: "pro-1",
    start: "2026-12-09T17:00:00.000Z",
    address: null,
    contact: { firstName: "Lucía", lastName: "Pérez", phone: "222 123 4567", email: "", comments: "" },
    bookingKey: "key-123",
    ...overrides,
  }
}

const failsWith = (r: PublicBookingRequest, text: string) => {
  expect(() => buildPublicBookingInput(catalog, r, now)).toThrow(DomainError)
  expect(() => buildPublicBookingInput(catalog, r, now)).toThrow(text)
}

describe("buildPublicBookingInput", () => {
  it("builds a pending web booking priced on the server from the catalog", () => {
    const input = buildPublicBookingInput(catalog, request(), now)
    expect(input).toMatchObject({
      client: { mode: "new", firstName: "Lucía", lastName: "Pérez", phone: "222 123 4567" },
      serviceId: "svc-glow-de-miin",
      professionalId: "pro-1",
      resourceId: "auto",
      status: "pending",
      source: "web",
      durationMin: 60,
      discountCents: 0,
      travelFeeCents: 0,
      depositCents: 25800, // 30 % of $860.00
      bookingKey: "key-123",
    })
    expect(input.basePriceCents).toBeUndefined()
  })

  it("charges the travel fee and travel time for home visits", () => {
    const address = { street: "Reforma", exteriorNumber: "10", interiorNumber: "", neighborhood: "Centro", municipality: "Puebla", postalCode: "72000", references: "", mapUrl: "" }
    const input = buildPublicBookingInput(catalog, request({ modality: "home", address }), now)
    expect(input.travelFeeCents).toBe(15000)
    expect(input.travelMin).toBe(30)
    expect(input.address?.postalCode).toBe("72000")
  })

  it("prices and reserves the combined time for two services", () => {
    const input = buildPublicBookingInput(catalog, request({
      additionalServices: [{ serviceId: "svc-hydra-luxe", variantId: null }],
    }), now)
    expect(input.durationMin).toBe(135)
    expect(input.basePriceCents).toBe(191300)
    expect(input.depositCents).toBe(57400)
    expect(input.serviceItems).toHaveLength(2)
    const db = createSeed(now)
    db.appointments = []
    db.timeBlocks = []
    const first = createAppointmentIn(db, input, now)
    expect(new Date(first.end).getTime() - new Date(first.start).getTime()).toBe(135 * 60_000)
    expect(first.pricing.services).toHaveLength(2)
    const beforeRejectedEdit = JSON.stringify(db)
    expect(() => updateAppointmentIn(db, first.id, { ...input, serviceItems: undefined }, now)).toThrow("varios rituales")
    expect(JSON.stringify(db)).toBe(beforeRejectedEdit)
    const overlapping = buildPublicBookingInput(catalog, request({ start: "2026-12-09T18:00:00.000Z", bookingKey: "key-other" }), now)
    expect(() => createAppointmentIn(db, overlapping, now)).toThrow(DomainError)
  })

  it("rejects duplicate selected services", () => {
    failsWith(request({ additionalServices: [{ serviceId: "svc-glow-de-miin", variantId: null }] }), "distintos")
  })

  it("rejects a combined booking when a later service's cabin is blocked", () => {
    const db = createSeed(now)
    db.appointments = []
    db.timeBlocks = [{
      id: "blk-body", kind: "maintenance", professionalId: null, resourceId: "res-cabin-2",
      start: "2026-12-09T18:00:00.000Z", end: "2026-12-09T19:00:00.000Z",
      reason: "Maintenance", createdAt: now.toISOString(),
    }]
    const input = buildPublicBookingInput(catalog, request({
      additionalServices: [{ serviceId: "svc-masaje-relajante", variantId: null }],
    }), now)
    expect(() => createAppointmentIn(db, input, now)).toThrow("cabina")
  })

  it("retains booking contact destinations for future notifications", () => {
    const input = buildPublicBookingInput(catalog, request({
      contact: { firstName: "Lucía", lastName: "Pérez", phone: "222 123 4567", email: "lucia@example.com", comments: "" },
    }), now)
    expect(input.reminders).toMatchObject({ phoneTo: "222 123 4567", emailTo: "lucia@example.com", whatsapp: true, email: true })
  })

  it("rejects services that are not offered publicly", () => {
    const hidden = { ...catalog, services: catalog.services.map((s) => (s.id === "svc-glow-de-miin" ? { ...s, publicVisible: false } : s)) }
    expect(() => buildPublicBookingInput(hidden, request(), now)).toThrow("Este ritual no está disponible")
  })

  it("rejects a modality the service does not offer", () => {
    failsWith(request({ serviceId: "svc-piedras-calientes", professionalId: "pro-2", modality: "home" }), "modalidad")
  })

  it("rejects slots inside the minimum notice or beyond the booking horizon", () => {
    failsWith(request({ start: "2026-12-07T16:00:00.000Z" }), "anticipación")
    failsWith(request({ start: "2027-03-01T17:00:00.000Z" }), "días")
  })

  it("rejects invalid contact data and missing booking keys", () => {
    failsWith(request({ contact: { firstName: "", lastName: "P", phone: "123", email: "", comments: "" } }), "nombre")
    failsWith(request({ bookingKey: "" }), "reserva")
  })
})
