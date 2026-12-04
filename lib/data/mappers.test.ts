import { describe, expect, it } from "vitest"
import { createSeed } from "@/mocks/seed"
import * as m from "./mappers"

// Rows coming back from Postgres carry the inserted columns plus server-side ones.
const asRow = <T>(insert: object, extra: object = {}) => ({ ...insert, ...extra }) as T

describe("row mappers", () => {
  const seed = createSeed(new Date("2026-12-07T15:00:00Z"))

  it("round-trips every seeded entity without losing fields", () => {
    for (const c of seed.categories) expect(m.toCategory(asRow(m.fromCategory(c)))).toEqual(c)
    for (const s of seed.services) expect(m.toService(asRow(m.fromService(s)))).toEqual(s)
    for (const p of seed.professionals) expect(m.toProfessional(asRow(m.fromProfessional(p)))).toEqual(p)
    for (const r of seed.resources) expect(m.toResource(asRow(m.fromResource(r)))).toEqual(r)
    for (const b of seed.timeBlocks) expect(m.toTimeBlock(asRow(m.fromTimeBlock(b)))).toEqual(b)
    for (const c of seed.clients) expect(m.toClient(asRow(m.fromClient(c), { phone_digits: "" }))).toEqual(c)
    for (const a of seed.appointments) expect(m.toAppointment(asRow(m.fromAppointment(a), { professional_range: null, resource_range: null }))).toEqual(a)
    for (const p of seed.payments) expect(m.toPayment(asRow(m.fromPayment(p)))).toEqual(p)
  })

  it("normalizes Postgres timestamp formats to ISO strings", () => {
    const [a] = seed.appointments
    const row = asRow<Parameters<typeof m.toAppointment>[0]>(m.fromAppointment(a), { start_at: "2026-12-07 16:00:00+00" })
    expect(m.toAppointment(row).start).toBe("2026-12-07T16:00:00.000Z")
  })
})
