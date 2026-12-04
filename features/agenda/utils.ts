import { addDays, endOfMonth, endOfWeek, startOfDay, startOfMonth, startOfWeek } from "date-fns"
import type { Appointment, ID, Service } from "@/types/domain"
import type { AgendaFilters, AgendaView } from "./store"

export const WEEK_OPTIONS = { weekStartsOn: 1 as const }

export function visibleRange(view: AgendaView, anchor: Date): { from: Date; to: Date } {
  switch (view) {
    case "week":
    case "list": {
      const from = startOfWeek(anchor, WEEK_OPTIONS)
      return { from, to: addDays(from, 7) }
    }
    case "month": {
      const from = startOfWeek(startOfMonth(anchor), WEEK_OPTIONS)
      return { from, to: addDays(endOfWeek(endOfMonth(anchor), WEEK_OPTIONS), 1) }
    }
    default: {
      const from = startOfDay(anchor)
      return { from, to: addDays(from, 1) }
    }
  }
}

export function stepAnchor(view: AgendaView, anchor: Date, direction: 1 | -1): Date {
  if (view === "month") {
    const d = new Date(anchor)
    d.setMonth(d.getMonth() + direction, 1)
    return d
  }
  if (view === "week" || view === "list") return addDays(anchor, 7 * direction)
  return addDays(anchor, direction)
}

export function filterAppointments(appointments: Appointment[], services: Service[], f: AgendaFilters): Appointment[] {
  const categoryOf = new Map(services.map((s) => [s.id, s.categoryId]))
  return appointments.filter(
    (a) =>
      (f.professionalIds.length === 0 || f.professionalIds.includes(a.professionalId)) &&
      (f.categoryIds.length === 0 || f.categoryIds.includes(categoryOf.get(a.serviceId) ?? "")) &&
      (f.statuses.length === 0 || f.statuses.includes(a.status)) &&
      (f.modality === "all" || a.modality === f.modality) &&
      (f.resourceIds.length === 0 || (a.resourceId !== null && f.resourceIds.includes(a.resourceId))),
  )
}

export interface PositionedEvent<T> {
  item: T
  lane: number
  lanes: number
}

/** Assigns side-by-side lanes to overlapping events within a column. */
export function layoutLanes<T extends { id: ID }>(items: T[], range: (item: T) => { start: number; end: number }): PositionedEvent<T>[] {
  const sorted = [...items].sort((a, b) => range(a).start - range(b).start || range(b).end - range(a).end)
  const result: PositionedEvent<T>[] = []
  let cluster: PositionedEvent<T>[] = []
  let clusterEnd = -Infinity
  const laneEnds: number[] = []

  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1))
    cluster.forEach((c) => (c.lanes = lanes))
    result.push(...cluster)
    cluster = []
    laneEnds.length = 0
  }

  for (const item of sorted) {
    const { start, end } = range(item)
    if (start >= clusterEnd && cluster.length) flush()
    let lane = laneEnds.findIndex((e) => e <= start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = end
    cluster.push({ item, lane, lanes: 1 })
    clusterEnd = Math.max(clusterEnd === -Infinity ? end : clusterEnd, end)
  }
  if (cluster.length) flush()
  return result
}
