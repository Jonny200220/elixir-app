import { describe, expect, it, vi } from "vitest"

const ROWS = Array.from({ length: 2500 }, (_, i) => ({ id: `row-${i}` }))
const CAP = 1000

vi.mock("./mappers", () => ({ toAppointment: (r: unknown) => r, toClient: (r: unknown) => r, toPayment: (r: unknown) => r, toTimeBlock: (r: unknown) => r }))
vi.mock("@/lib/supabase/client", () => ({
  getBrowserClient: () => ({
    from: () => {
      // Every filter returns the same builder; range() answers like PostgREST with max_rows = CAP.
      const builder: Record<string, unknown> = {}
      for (const name of ["select", "order", "eq", "gt", "lt"]) builder[name] = () => builder
      builder.range = async (from: number, to: number) => ({ data: ROWS.slice(from, Math.min(to + 1, from + CAP)), error: null })
      return builder
    },
  }),
}))

import { reads } from "./reads"

describe("list reads", () => {
  it("return every row past the server's 1000-row response cap", async () => {
    expect(await reads.appointments()).toHaveLength(2500)
    expect(await reads.appointments({ from: "2026-01-01T00:00:00Z", to: "2027-01-01T00:00:00Z" })).toHaveLength(2500)
    expect(await reads.clients()).toHaveLength(2500)
    expect(await reads.payments({ clientId: "cli-1" })).toHaveLength(2500)
    expect(await reads.timeBlocks()).toHaveLength(2500)
  })
})
