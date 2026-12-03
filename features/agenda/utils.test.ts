import { describe, expect, it } from "vitest"
import { layoutLanes, stepAnchor, visibleRange } from "./utils"

const ev = (id: string, start: number, end: number) => ({ id, start, end })
const range = (e: { start: number; end: number }) => e

describe("layoutLanes", () => {
  it("keeps back-to-back events in a single lane", () => {
    const r = layoutLanes([ev("a", 0, 60), ev("b", 60, 120)], range)
    expect(r.map((p) => [p.item.id, p.lane, p.lanes])).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ])
  })

  it("splits overlapping events side by side within their cluster only", () => {
    const r = layoutLanes([ev("a", 0, 60), ev("b", 30, 90), ev("c", 200, 260)], range)
    const byId = Object.fromEntries(r.map((p) => [p.item.id, p]))
    expect(byId.a.lanes).toBe(2)
    expect(byId.b.lane).toBe(1)
    expect(byId.c).toMatchObject({ lane: 0, lanes: 1 })
  })
})

describe("visible range", () => {
  it("starts weeks on Monday and steps by view", () => {
    const wed = new Date(2026, 11, 9)
    expect(visibleRange("week", wed).from.getDay()).toBe(1)
    expect(stepAnchor("day", wed, 1).getDate()).toBe(10)
    expect(stepAnchor("month", wed, -1).getMonth()).toBe(10)
  })
})
