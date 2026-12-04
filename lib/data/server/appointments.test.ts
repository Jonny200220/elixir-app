import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AppointmentInput } from "@/mocks/repositories/appointment-ops"
import { makeAppointment } from "@/lib/domain/test-fixtures"

const mocks = vi.hoisted(() => ({
  lookups: [] as unknown[],
  loadWorkingSet: vi.fn(), persist: vi.fn(), createAppointmentIn: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.lookups.shift(), error: null }) }) }) }),
  }),
}))
vi.mock("../mappers", () => ({ toAppointment: (row: unknown) => row }))
vi.mock("./working-set", () => ({
  check: (result: { data: unknown }) => result.data,
  loadWorkingSet: mocks.loadWorkingSet,
  persist: mocks.persist,
}))
vi.mock("@/mocks/repositories/appointment-ops", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/mocks/repositories/appointment-ops")>(),
  createAppointmentIn: mocks.createAppointmentIn,
}))

import { createAppointmentWithOutcome } from "./appointments"

const appointment = makeAppointment()
const input = {
  bookingKey: "retry-key", start: appointment.start, durationMin: 60,
  client: { mode: "new", phone: "2221234567" },
} as AppointmentInput

beforeEach(() => {
  vi.clearAllMocks()
  mocks.lookups = []
  mocks.loadWorkingSet.mockResolvedValue({ appointments: [] })
  mocks.persist.mockResolvedValue(undefined)
  mocks.createAppointmentIn.mockReturnValue(appointment)
})

describe("booking notification creation outcome", () => {
  it("marks a sequential retry as existing", async () => {
    mocks.lookups.push(appointment)
    expect(await createAppointmentWithOutcome(input)).toEqual({ appointment, created: false })
    expect(mocks.persist).not.toHaveBeenCalled()
  })

  it("marks a newly persisted booking as created", async () => {
    mocks.lookups.push(null)
    expect(await createAppointmentWithOutcome(input)).toEqual({ appointment, created: true })
  })

  it("marks a booking-key race loser as existing", async () => {
    mocks.lookups.push(null, appointment)
    mocks.persist.mockRejectedValueOnce({ code: "23505", message: "duplicate booking_key" })
    expect(await createAppointmentWithOutcome(input)).toEqual({ appointment, created: false })
  })
})
