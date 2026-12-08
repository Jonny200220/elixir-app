import { describe, expect, it, vi } from "vitest"
import { DomainError } from "@/mocks/repositories/appointment-ops"
import type { getAdminClient } from "@/lib/supabase/admin"
import { assertPendingBookingLimit, MAX_PENDING_WEB_BOOKINGS } from "./pending-limit"

vi.mock("server-only", () => ({}))

const NOW = new Date("2026-12-07T10:00:00Z")

function fakeAdmin(state: { existingKey?: boolean; clientId?: string | null; pending?: number }) {
  const filters: string[] = []
  const admin = {
    from: (table: string) => {
      const builder = {
        select: () => builder,
        eq: (column: string, value: string) => (filters.push(`${table}.${column}=${value}`), builder),
        gt: (column: string, value: string) => (filters.push(`${table}.${column}>${value}`), builder),
        maybeSingle: async () => ({
          data: table === "clients" ? (state.clientId ? { id: state.clientId } : null) : state.existingKey ? { id: "apt-1" } : null,
          error: null,
        }),
        then: (resolve: (r: { count: number; error: null }) => unknown) => resolve({ count: state.pending ?? 0, error: null }),
      }
      return builder
    },
  }
  return { admin: admin as unknown as ReturnType<typeof getAdminClient>, filters }
}

describe("public booking pending limit", () => {
  it(`refuses a new booking when the phone already has ${MAX_PENDING_WEB_BOOKINGS} upcoming pending bookings`, async () => {
    const { admin, filters } = fakeAdmin({ clientId: "cli-1", pending: MAX_PENDING_WEB_BOOKINGS })
    await expect(assertPendingBookingLimit(admin, "+52 55 1234 5678", "key-1", NOW)).rejects.toBeInstanceOf(DomainError)
    expect(filters).toEqual(expect.arrayContaining([
      "clients.phone_digits=525512345678",
      "appointments.client_id=cli-1",
      "appointments.status=pending",
      `appointments.end_at>${NOW.toISOString()}`,
    ]))
  })

  it("allows a booking under the limit or from an unknown phone", async () => {
    await expect(assertPendingBookingLimit(fakeAdmin({ clientId: "cli-1", pending: 1 }).admin, "5512345678", "key-1", NOW)).resolves.toBeUndefined()
    await expect(assertPendingBookingLimit(fakeAdmin({ clientId: null }).admin, "5512345678", "key-1", NOW)).resolves.toBeUndefined()
  })

  it("lets a retry of an existing booking key through, so idempotent retries still answer", async () => {
    const { admin } = fakeAdmin({ existingKey: true, clientId: "cli-1", pending: 9 })
    await expect(assertPendingBookingLimit(admin, "5512345678", "key-1", NOW)).resolves.toBeUndefined()
  })
})
