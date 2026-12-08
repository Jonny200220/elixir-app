import { describe, expect, it } from "vitest"
import { addDays, startOfDay } from "date-fns"
import { createSeed } from "../seed"
import { checkAvailability, appointmentToCandidate, findAvailableSlots } from "@/lib/domain/availability"
import {
  changeStatusIn,
  createAppointmentIn,
  DomainError,
  registerPaymentIn,
  resolveClient,
  rescheduleIn,
  type AppointmentInput,
} from "./appointment-ops"

const NOW = new Date(2026, 11, 3, 8, 0)

function freshDb() {
  return createSeed(NOW)
}

function firstFreeSlot(db: ReturnType<typeof freshDb>, serviceId: string, modality: "studio" | "home" = "studio") {
  for (let d = 20; d < 40; d++) {
    const slots = findAvailableSlots(db, {
      serviceId,
      variantId: null,
      modality,
      professionalId: "any",
      date: addDays(startOfDay(NOW), d),
      stepMin: 30,
      travelMin: modality === "home" ? 30 : 0,
      now: NOW,
    })
    if (slots.length) return slots[0]
  }
  throw new Error("no slot")
}

function input(overrides: Partial<AppointmentInput> = {}): AppointmentInput {
  return {
    client: { mode: "new", firstName: "Prueba", lastName: "Demo", phone: "55 1234 5678" },
    serviceId: "svc-glow-de-miin",
    variantId: null,
    professionalId: "pro-1",
    resourceId: "auto",
    modality: "studio",
    address: null,
    travelMin: 0,
    start: new Date().toISOString(),
    durationMin: 60,
    status: "pending",
    source: "web",
    discountCents: 0,
    travelFeeCents: 0,
    depositCents: 0,
    notes: "",
    reminders: { whatsapp: true, email: false, hoursBefore: 24 },
    ...overrides,
  }
}

describe("seed", () => {
  it("contains no conflicting active appointments", () => {
    const db = freshDb()
    expect(db.appointments.length).toBeGreaterThan(40)
    for (const a of db.appointments.filter((x) => x.status !== "cancelled")) {
      const conflicts = checkAvailability(db, appointmentToCandidate(a)).filter((c) => c.code.endsWith("busy"))
      expect(conflicts, a.folio).toEqual([])
    }
  })
})

describe("createAppointmentIn", () => {
  it("creates the appointment, a new client and a folio", () => {
    const db = freshDb()
    const slot = firstFreeSlot(db, "svc-glow-de-miin")
    const clients = db.clients.length
    const a = createAppointmentIn(db, input({ start: slot.start.toISOString(), professionalId: slot.professionalId }), NOW)
    expect(a.folio).toMatch(/^EM-\d{4}$/)
    expect(a.resourceId).toBe("res-cabin-1")
    expect(db.clients.length).toBe(clients + 1)
    expect(a.pricing.totalCents).toBe(86000)
  })

  it("is idempotent by booking key (double click / reload)", () => {
    const db = freshDb()
    const slot = firstFreeSlot(db, "svc-glow-de-miin")
    const req = input({ start: slot.start.toISOString(), professionalId: slot.professionalId, bookingKey: "key-1" })
    const a = createAppointmentIn(db, req, NOW)
    const b = createAppointmentIn(db, req, NOW)
    expect(b.id).toBe(a.id)
    expect(db.appointments.filter((x) => x.bookingKey === "key-1")).toHaveLength(1)
  })

  it("rejects a conflicting slot without creating a client", () => {
    const db = freshDb()
    const slot = firstFreeSlot(db, "svc-glow-de-miin")
    createAppointmentIn(db, input({ start: slot.start.toISOString(), professionalId: slot.professionalId }), NOW)
    const clients = db.clients.length
    expect(() =>
      createAppointmentIn(
        db,
        input({ start: slot.start.toISOString(), professionalId: slot.professionalId, client: { mode: "new", firstName: "Otra", lastName: "", phone: "55 9999 0000" } }),
        NOW,
      ),
    ).toThrow(DomainError)
    expect(db.clients.length).toBe(clients)
  })

  it("home visits require an address and never take a cabin", () => {
    const db = freshDb()
    const slot = firstFreeSlot(db, "svc-masaje-relajante", "home")
    const base = input({ serviceId: "svc-masaje-relajante", modality: "home", travelMin: 30, travelFeeCents: 15000, start: slot.start.toISOString(), professionalId: slot.professionalId })
    expect(() => createAppointmentIn(db, base, NOW)).toThrow(/dirección/)
    const a = createAppointmentIn(
      db,
      { ...base, address: { street: "Calle", exteriorNumber: "1", neighborhood: "Centro", municipality: "Puebla", postalCode: "72000" } },
      NOW,
    )
    expect(a.resourceId).toBeNull()
    expect(a.pricing.totalCents).toBe(60000 + 15000)
  })
})

describe("rescheduleIn", () => {
  it("reverts invalid moves and leaves the appointment unchanged", () => {
    const db = freshDb()
    const s1 = firstFreeSlot(db, "svc-glow-de-miin")
    const a = createAppointmentIn(db, input({ start: s1.start.toISOString(), professionalId: s1.professionalId }), NOW)
    const later = new Date(new Date(a.end).getTime())
    const b = createAppointmentIn(
      db,
      input({ start: later.toISOString(), professionalId: a.professionalId, client: { mode: "existing", clientId: a.clientId } }),
      NOW,
    )
    const before = JSON.stringify(b)
    expect(() => rescheduleIn(db, b.id, { start: a.start, durationMin: 60 }, NOW)).toThrow(DomainError)
    expect(JSON.stringify(db.appointments.find((x) => x.id === b.id))).toBe(before)
  })

  it("allows resizing over its own previous time", () => {
    const db = freshDb()
    const s1 = firstFreeSlot(db, "svc-glow-de-miin")
    const a = createAppointmentIn(db, input({ start: s1.start.toISOString(), professionalId: s1.professionalId }), NOW)
    const moved = rescheduleIn(db, a.id, { start: a.start, durationMin: 45 }, NOW)
    expect(new Date(moved.end).getTime() - new Date(moved.start).getTime()).toBe(45 * 60_000)
    expect(moved.changes.at(-1)?.description).toMatch(/Reprogramada/)
  })
})

describe("status and payments", () => {
  it("runs the full flow and never duplicates a payment", () => {
    const db = freshDb()
    const s1 = firstFreeSlot(db, "svc-glow-de-miin")
    const a = createAppointmentIn(db, input({ start: s1.start.toISOString(), professionalId: s1.professionalId }), NOW)
    for (const to of ["confirmed", "arrived", "in_progress", "completed"] as const) changeStatusIn(db, a.id, to, "", NOW)
    expect(db.appointments.find((x) => x.id === a.id)?.status).toBe("completed")
    expect(() => changeStatusIn(db, a.id, "cancelled", "", NOW)).toThrow(DomainError)

    const pay = { appointmentId: a.id, amountCents: 86000, method: "card" as const, kind: "payment" as const, note: "", idempotencyKey: "pay-1" }
    const p1 = registerPaymentIn(db, pay, NOW)
    const p2 = registerPaymentIn(db, pay, NOW)
    expect(p2.id).toBe(p1.id)
    expect(db.payments.filter((p) => p.appointmentId === a.id)).toHaveLength(1)
    expect(db.appointments.find((x) => x.id === a.id)?.paymentStatus).toBe("paid")
    expect(() => registerPaymentIn(db, { ...pay, idempotencyKey: "pay-2", amountCents: 100 }, NOW)).toThrow(/saldo/)
  })
})

describe("generated ids", () => {
  // The server only loads a slice of the database, so ids must not depend on in-memory counts.
  it("does not reuse client or payment ids for requests in the same millisecond", () => {
    const seed = freshDb()
    const copy = () => ({ ...structuredClone(seed), clients: [], payments: [] })
    const ref = { mode: "new" as const, firstName: "Ana", lastName: "", phone: "5512345678" }
    expect(resolveClient(copy(), ref, NOW).id).not.toBe(resolveClient(copy(), { ...ref, phone: "5587654321" }, NOW).id)

    const a = seed.appointments.find((x) => x.status !== "cancelled" && x.pricing.totalCents > 100)!
    const pay = (key: string) =>
      registerPaymentIn(copy(), { appointmentId: a.id, amountCents: 100, method: "cash", kind: "payment", note: "", idempotencyKey: key }, NOW)
    expect(pay("k1").id).not.toBe(pay("k2").id)
  })
})
