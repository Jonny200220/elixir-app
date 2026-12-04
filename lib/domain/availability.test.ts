import { describe, expect, it } from "vitest"
import {
  appointmentToCandidate,
  checkAvailability,
  findAvailableSlots,
  type SlotCandidate,
} from "./availability"
import { at, makeAppointment, makeBlock, makeData, MONDAY } from "./test-fixtures"

function candidate(overrides: Partial<SlotCandidate> = {}): SlotCandidate {
  return {
    appointmentId: null,
    professionalId: "pro-a",
    resourceId: "res-1",
    serviceId: "svc-facial",
    modality: "studio",
    start: at(11),
    durationMin: 60,
    prepMin: 0,
    cleanupMin: 0,
    travelMin: 0,
    ...overrides,
  }
}

const codes = (c: { code: string }[]) => c.map((x) => x.code)

describe("checkAvailability", () => {
  it("allows contiguous appointments when there are no buffers (half-open intervals)", () => {
    const data = makeData({ appointments: [makeAppointment()] }) // 10:00–11:00
    expect(checkAvailability(data, candidate({ start: at(11) }))).toEqual([])
  })

  it("rejects overlap for the same professional", () => {
    const data = makeData({ appointments: [makeAppointment()] })
    const result = checkAvailability(data, candidate({ start: at(10, 30), resourceId: "res-2" }))
    expect(codes(result)).toContain("professional_busy")
  })

  it("rejects overlap for the same exclusive resource with another professional", () => {
    const data = makeData({ appointments: [makeAppointment()] })
    const result = checkAvailability(data, candidate({ professionalId: "pro-b", start: at(10, 30) }))
    expect(codes(result)).toEqual(["resource_busy"])
  })

  it("rejects contiguous slots when preparation would overlap", () => {
    const data = makeData({ appointments: [makeAppointment()] })
    const result = checkAvailability(data, candidate({ serviceId: "svc-buffered", start: at(11), prepMin: 15 }))
    expect(codes(result)).toContain("professional_busy")
  })

  it("rejects when the existing appointment's cleanup overlaps the new one", () => {
    const data = makeData({ appointments: [makeAppointment({ cleanupMin: 15 })] })
    const result = checkAvailability(data, candidate({ start: at(11) }))
    expect(codes(result)).toContain("professional_busy")
  })

  it("ignores cancelled appointments", () => {
    const data = makeData({ appointments: [makeAppointment({ status: "cancelled" })] })
    expect(checkAvailability(data, candidate({ start: at(10) }))).toEqual([])
  })

  it("excludes the appointment being edited from its own check", () => {
    const apt = makeAppointment()
    const data = makeData({ appointments: [apt] })
    const moved = { ...appointmentToCandidate(apt), start: at(10, 30) }
    expect(checkAvailability(data, moved)).toEqual([])
  })

  it("home visits block travel time but not a cabin", () => {
    const data = makeData({ appointments: [makeAppointment({ professionalId: "pro-b" })] }) // pro-b in res-1 10–11
    const home = candidate({ modality: "home", resourceId: null, start: at(10), travelMin: 30 })
    expect(checkAvailability(data, home)).toEqual([])

    const busy = makeData({ appointments: [makeAppointment()] }) // pro-a 10–11
    const afterWithTravel = candidate({ modality: "home", resourceId: null, start: at(11), travelMin: 30 })
    expect(codes(checkAvailability(busy, afterWithTravel))).toContain("professional_busy")
  })

  it("rejects a home visit that requests a cabin", () => {
    const result = checkAvailability(makeData(), candidate({ modality: "home", resourceId: "res-1" }))
    expect(codes(result)).toContain("home_without_resource")
  })

  it("rejects slots overlapping a scheduled break", () => {
    const result = checkAvailability(makeData(), candidate({ start: at(13, 30) }))
    expect(codes(result)).toContain("professional_break")
  })

  it("rejects slots outside working hours or on days off", () => {
    expect(codes(checkAvailability(makeData(), candidate({ start: at(18, 30) })))).toContain("outside_hours")
    const sunday = new Date(2026, 11, 6)
    expect(codes(checkAvailability(makeData(), candidate({ start: at(10, 0, sunday) })))).toContain("outside_hours")
  })

  it("rejects slots overlapping a time block for the professional or for everyone", () => {
    const own = makeData({ timeBlocks: [makeBlock()] })
    expect(codes(checkAvailability(own, candidate({ start: at(16, 30) })))).toContain("time_block")
    const global = makeData({ timeBlocks: [makeBlock({ professionalId: null })] })
    expect(codes(checkAvailability(global, candidate({ professionalId: "pro-b", start: at(16) })))).toContain("time_block")
  })

  it("rejects a resource under maintenance", () => {
    const data = makeData({ timeBlocks: [makeBlock({ kind: "maintenance", professionalId: null, resourceId: "res-1" })] })
    expect(codes(checkAvailability(data, candidate({ start: at(16) })))).toEqual(["resource_unavailable"])
    expect(checkAvailability(data, candidate({ start: at(16), resourceId: "res-2", serviceId: "svc-massage" }))).toEqual([])
  })

  it("rejects professionals not authorized for the service", () => {
    const data = makeData()
    data.professionals[1] = { ...data.professionals[1], serviceIds: [] }
    expect(codes(checkAvailability(data, candidate({ professionalId: "pro-b" })))).toContain("professional_not_authorized")
  })

  it("requires an eligible resource for in-studio services", () => {
    expect(codes(checkAvailability(makeData(), candidate({ resourceId: null })))).toContain("resource_required")
    expect(codes(checkAvailability(makeData(), candidate({ resourceId: "res-2" })))).toContain("resource_not_eligible")
  })
})

describe("findAvailableSlots", () => {
  it("does not offer a start that overlaps another appointment during a second service", () => {
    const data = makeData({ appointments: [makeAppointment({
      start: at(12).toISOString(), end: at(13).toISOString(), resourceId: "res-2",
    })], professionals: [makeData().professionals[0]] })
    const slots = findAvailableSlots(data, {
      serviceId: "svc-facial", variantId: null,
      additionalServices: [{ serviceId: "svc-massage", variantId: null }],
      modality: "studio", professionalId: "pro-a", date: MONDAY,
      stepMin: 60, travelMin: 0, now: new Date(2026, 11, 1),
    })
    expect(slots.some((slot) => slot.start.getHours() === 10 && slot.end.getHours() === 12)).toBe(true)
    expect(slots.some((slot) => slot.start.getHours() === 11)).toBe(false)
  })

  it("does not offer a combination when the second service's cabin is blocked", () => {
    const data = makeData({
      professionals: [makeData().professionals[0]],
      timeBlocks: [makeBlock({ resourceId: "res-2", professionalId: null, start: at(11).toISOString(), end: at(12).toISOString() })],
    })
    const slots = findAvailableSlots(data, {
      serviceId: "svc-facial", variantId: null,
      additionalServices: [{ serviceId: "svc-massage", variantId: null }],
      modality: "studio", professionalId: "pro-a", date: MONDAY,
      stepMin: 60, travelMin: 0, now: new Date(2026, 11, 1),
    })
    expect(slots.some((slot) => slot.start.getHours() === 10)).toBe(false)
  })

  it("returns only valid start times and auto-assigns a free resource", () => {
    const data = makeData({ appointments: [makeAppointment()] }) // pro-a 10–11
    const slots = findAvailableSlots(data, {
      serviceId: "svc-facial",
      variantId: null,
      modality: "studio",
      professionalId: "pro-a",
      date: MONDAY,
      stepMin: 30,
      travelMin: 0,
      now: new Date(2026, 11, 1),
    })
    const times = slots.map((s) => `${s.start.getHours()}:${String(s.start.getMinutes()).padStart(2, "0")}`)
    expect(times).toContain("9:00")
    expect(times).not.toContain("9:30") // 9:30–10:30 overlaps
    expect(times).not.toContain("10:00")
    expect(times).toContain("11:00")
    expect(times).not.toContain("13:30") // break 14–15
    expect(times).toContain("15:00")
    expect(times).not.toContain("18:30") // ends after 19:00
    expect(slots.every((s) => s.resourceId === "res-1")).toBe(true)
  })

  it("offers any available professional when none is chosen", () => {
    const data = makeData({ appointments: [makeAppointment()] }) // pro-a busy 10–11, res-1 busy
    const slots = findAvailableSlots(data, {
      serviceId: "svc-massage",
      variantId: null,
      modality: "studio",
      professionalId: "any",
      date: MONDAY,
      stepMin: 60,
      travelMin: 0,
      now: new Date(2026, 11, 1),
    })
    const ten = slots.find((s) => s.start.getHours() === 10)
    expect(ten?.professionalId).toBe("pro-b")
    expect(ten?.resourceId).toBe("res-2")
  })

  it("does not offer slots in the past or inside the lead time", () => {
    const slots = findAvailableSlots(makeData(), {
      serviceId: "svc-facial",
      variantId: null,
      modality: "studio",
      professionalId: "pro-a",
      date: MONDAY,
      stepMin: 60,
      travelMin: 0,
      now: at(12),
      leadMin: 60,
    })
    expect(slots[0]?.start.getHours()).toBe(13)
  })
})

describe("business time zone", () => {
  // Tokyo (UTC+9) never matches the machine or server zone used to run tests here.
  const timeZone = "Asia/Tokyo"

  it("evaluates working hours in the business time zone, not the process zone", () => {
    const data = makeData({ timeZone })
    // Monday 10:00 in Tokyo.
    const start = new Date("2026-12-07T01:00:00Z")
    expect(checkAvailability(data, candidate({ start }))).toEqual([])
  })

  it("rejects a slot outside working hours in the business time zone", () => {
    const data = makeData({ timeZone })
    // Monday 08:00 in Tokyo, before the 09:00 opening.
    const start = new Date("2026-12-06T23:00:00Z")
    expect(codes(checkAvailability(data, candidate({ start })))).toContain("outside_hours")
  })

  it("generates slots from the business day start", () => {
    const data = makeData({ timeZone })
    const slots = findAvailableSlots(data, {
      serviceId: "svc-facial",
      variantId: null,
      modality: "studio",
      professionalId: "pro-a",
      date: new Date("2026-12-07T00:00:00+09:00"),
      stepMin: 30,
      travelMin: 0,
      now: new Date("2026-12-01T00:00:00Z"),
    })
    expect(slots[0]?.start.toISOString()).toBe("2026-12-07T00:00:00.000Z") // 09:00 Tokyo
  })
})
