import { describe, expect, it, vi } from "vitest"
import { createSeed } from "@/mocks/seed"
import { DomainError, registerPaymentIn } from "@/mocks/repositories/appointment-ops"
import type { getAdminClient } from "@/lib/supabase/admin"
import { persist, type WorkingSet } from "./working-set"

vi.mock("server-only", () => ({}))

const NOW = new Date(2026, 11, 3, 8, 0)

/** Records every write; `stale` makes guarded appointment updates match no row. */
function fakeAdmin(opts: { stale?: boolean; insertError?: Record<string, unknown> } = {}) {
  const calls: string[] = []
  const ids = (rows: { id?: string }[]) => rows.map((r) => r.id).join(",")
  const admin = {
    from: (table: string) => ({
      insert: async (rows: { id?: string }[]) => {
        calls.push(`insert:${table}:${ids(rows)}`)
        return { data: null, error: opts.insertError?.[table] ?? null }
      },
      upsert: async (rows: { id?: string }[]) => {
        calls.push(`upsert:${table}:${ids(rows)}`)
        return { data: null, error: null }
      },
      update: () => ({
        eq: (_c: string, id: string) => ({
          eq: (_v: string, version: string) => ({
            select: async () => {
              calls.push(`update:${table}:${id}@${version}`)
              return { data: opts.stale ? [] : [{ id }], error: null }
            },
          }),
        }),
      }),
      delete: () => ({
        in: async (_c: string, list: string[]) => {
          calls.push(`delete:${table}:${list.join(",")}`)
          return { error: null }
        },
      }),
    }),
  }
  return { admin: admin as unknown as ReturnType<typeof getAdminClient>, calls }
}

function workingSet(): WorkingSet {
  const db = createSeed(NOW)
  const appointment = db.appointments.find((a) => a.status !== "cancelled" && a.pricing.totalCents > 100)!
  return {
    ...db,
    appointments: [appointment],
    payments: [],
    clients: [],
    timeZone: "America/Mexico_City",
    appointmentVersions: { [appointment.id]: "v1" },
  }
}

function withPayment() {
  const before = workingSet()
  const after = structuredClone(before)
  const payment = registerPaymentIn(after, {
    appointmentId: after.appointments[0].id, amountCents: 100, method: "cash", kind: "payment", note: "", idempotencyKey: "k1",
  }, NOW)
  return { before, after, appointmentId: after.appointments[0].id, paymentId: payment.id }
}

describe("persist", () => {
  it("saves the payment before the guarded appointment update", async () => {
    const { before, after, appointmentId, paymentId } = withPayment()
    const { admin, calls } = fakeAdmin()
    await persist(admin, before, after)
    expect(calls).toEqual([`insert:payments:${paymentId}`, `update:appointments:${appointmentId}@v1`])
  })

  it("rejects a stale appointment and removes the payment it just saved", async () => {
    const { before, after, paymentId } = withPayment()
    const { admin, calls } = fakeAdmin({ stale: true })
    await expect(persist(admin, before, after)).rejects.toBeInstanceOf(DomainError)
    expect(calls.at(-1)).toBe(`delete:payments:${paymentId}`)
  })

  it("removes a new client when the database rejects the new appointment", async () => {
    const before = workingSet()
    const after = structuredClone(before)
    const client = { ...createSeed(NOW).clients[0], id: "cli-new" }
    after.clients.push(client)
    after.appointments.push({ ...after.appointments[0], id: "apt-new", clientId: client.id })
    const { admin, calls } = fakeAdmin({ insertError: { appointments: { code: "23P01", message: "overlap" } } })
    await expect(persist(admin, before, after)).rejects.toMatchObject({ code: "23P01" })
    expect(calls).toEqual(["insert:clients:cli-new", "insert:appointments:apt-new", "delete:clients:cli-new"])
  })
})
