import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AppointmentInput } from "@/mocks/repositories/appointment-ops"
import type { Staff } from "@/lib/auth/permissions"

const mocks = vi.hoisted(() => ({
  staff: null as unknown as Staff,
  /** Client that owns the phone typed for a "new" client, if any. */
  phoneOwner: null as { id: string } | null,
  /** Appointments of the worker's professional with the requested client. */
  attended: 0,
  createAppointment: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/staff", () => ({ requireStaff: async () => mocks.staff, AuthError: class AuthError extends Error {} }))
vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: () => ({
    from: (table: string) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: async () => ({ data: table === "clients" ? mocks.phoneOwner : null, error: null }),
        then: (resolve: (r: { count: number; error: null }) => unknown) => resolve({ count: mocks.attended, error: null }),
      }
      return builder
    },
  }),
}))
vi.mock("./server/appointments", () => ({ createAppointment: mocks.createAppointment }))

import { createAppointmentAction } from "./actions"

const worker: Staff = { userId: "u1", email: "w@example.com", name: "W", role: "worker", professionalId: "pro-1" }
const admin: Staff = { ...worker, role: "admin", professionalId: null }
const input = (client: AppointmentInput["client"]) => ({ professionalId: "pro-1", client }) as AppointmentInput

beforeEach(() => {
  vi.clearAllMocks()
  mocks.phoneOwner = null
  mocks.attended = 0
  mocks.createAppointment.mockResolvedValue({ id: "apt-1" })
})

describe("createAppointmentAction client access", () => {
  it("refuses a worker booking a client they do not attend", async () => {
    mocks.staff = worker
    const result = await createAppointmentAction(input({ mode: "existing", clientId: "cli-other" }))
    expect(result.ok).toBe(false)
    expect(mocks.createAppointment).not.toHaveBeenCalled()
  })

  it("refuses a worker reaching an existing client through their phone number", async () => {
    mocks.staff = worker
    mocks.phoneOwner = { id: "cli-other" }
    const result = await createAppointmentAction(input({ mode: "new", firstName: "Ana", lastName: "", phone: "5512345678" }))
    expect(result.ok).toBe(false)
    expect(mocks.createAppointment).not.toHaveBeenCalled()
  })

  it("lets a worker book attended clients and genuinely new ones", async () => {
    mocks.staff = worker
    mocks.attended = 1
    expect((await createAppointmentAction(input({ mode: "existing", clientId: "cli-mine" }))).ok).toBe(true)
    mocks.attended = 0
    expect((await createAppointmentAction(input({ mode: "new", firstName: "Ana", lastName: "", phone: "5512345678" }))).ok).toBe(true)
  })

  it("keeps admins unrestricted", async () => {
    mocks.staff = admin
    expect((await createAppointmentAction(input({ mode: "existing", clientId: "cli-other" }))).ok).toBe(true)
  })
})
