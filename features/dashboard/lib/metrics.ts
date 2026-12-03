import { addDays, endOfDay, endOfMonth, endOfWeek, startOfDay, startOfMonth, startOfWeek } from "date-fns"
import type {
  Appointment,
  AppointmentStatus,
  Cents,
  Client,
  Payment,
  Professional,
  Service,
  ServiceCategory,
  TimeBlock,
  Weekday,
} from "@/types/domain"
import { paidAmount } from "@/lib/domain/payments"
import { toMinutes } from "@/features/professionals/lib/schedule"

export type Period = "today" | "week" | "month"

export const PERIOD_LABEL: Record<Period, string> = { today: "Hoy", week: "Esta semana", month: "Este mes" }

export function periodRange(period: Period, now: Date): { from: Date; to: Date } {
  switch (period) {
    case "week":
      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) }
    case "month":
      return { from: startOfMonth(now), to: endOfMonth(now) }
    default:
      return { from: startOfDay(now), to: endOfDay(now) }
  }
}

const minutesBetween = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / 60000)

/** Minutes of `[start, end)` that fall inside `[from, to]`. */
function overlapMinutes(start: Date, end: Date, from: Date, to: Date) {
  return minutesBetween(new Date(Math.max(start.getTime(), from.getTime())), new Date(Math.min(end.getTime(), to.getTime())))
}

/**
 * Available working minutes in the range: per active professional and day, the scheduled span
 * minus breaks, skipping days covered by a vacation/day-off block. A simplification: partial
 * blocks and resource limits are not subtracted.
 */
export function availableMinutes(professionals: Professional[], blocks: TimeBlock[], from: Date, to: Date): number {
  let total = 0
  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) {
    const dayStart = day
    const dayEnd = addDays(day, 1)
    for (const pro of professionals) {
      if (!pro.active) continue
      const sched = pro.schedule[day.getDay() as Weekday]
      if (!sched?.enabled) continue
      const off = blocks.some(
        (b) =>
          (b.kind === "vacation" || b.kind === "day_off") &&
          (b.professionalId === pro.id || b.professionalId === null) &&
          b.resourceId === null &&
          new Date(b.start) <= dayStart &&
          new Date(b.end) >= dayEnd,
      )
      if (off) continue
      const start = new Date(day)
      start.setHours(0, toMinutes(sched.start), 0, 0)
      const end = new Date(day)
      end.setHours(0, toMinutes(sched.end), 0, 0)
      let minutes = overlapMinutes(start, end, from, to)
      for (const br of sched.breaks) {
        const bs = new Date(day)
        bs.setHours(0, toMinutes(br.start), 0, 0)
        const be = new Date(day)
        be.setHours(0, toMinutes(br.end), 0, 0)
        minutes -= overlapMinutes(new Date(Math.max(bs.getTime(), start.getTime())), new Date(Math.min(be.getTime(), end.getTime())), from, to)
      }
      total += Math.max(0, minutes)
    }
  }
  return Math.round(total)
}

export interface DashboardMetrics {
  total: number
  byStatus: Record<AppointmentStatus, number>
  collectedCents: Cents
  expectedCents: Cents
  averageTicketCents: Cents | null
  completedCount: number
  newClients: number
  bookedMinutes: number
  availableMinutes: number
  occupancy: number | null
  popular: { name: string; count: number }[]
  categorySplit: { slug: string; name: string; count: number }[]
}

const STATUSES: AppointmentStatus[] = ["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show"]

export function computeMetrics(input: {
  appointments: Appointment[]
  payments: Payment[]
  clients: Client[]
  services: Service[]
  categories: ServiceCategory[]
  professionals: Professional[]
  blocks: TimeBlock[]
  from: Date
  to: Date
}): DashboardMetrics {
  const { from, to } = input
  const inRange = (iso: string) => {
    const d = new Date(iso)
    return d >= from && d <= to
  }
  // Appointments that start inside the period.
  const appts = input.appointments.filter((a) => inRange(a.start))
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<AppointmentStatus, number>
  for (const a of appts) byStatus[a.status] += 1

  const active = appts.filter((a) => a.status !== "cancelled")
  const completed = appts.filter((a) => a.status === "completed")
  const expectedCents = active.reduce((s, a) => s + a.pricing.totalCents, 0)
  const collectedCents = paidAmount(input.payments.filter((p) => inRange(p.createdAt)))
  const completedTotal = completed.reduce((s, a) => s + a.pricing.totalCents, 0)

  const booked = input.appointments
    .filter((a) => a.status !== "cancelled" && a.status !== "no_show")
    .reduce((s, a) => s + overlapMinutes(new Date(a.start), new Date(a.end), from, to), 0)
  const available = availableMinutes(input.professionals, input.blocks, from, to)

  const svc = new Map(input.services.map((s) => [s.id, s]))
  const counts = new Map<string, number>()
  for (const a of active) {
    const name = svc.get(a.serviceId)?.name ?? a.pricing.serviceName
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const popular = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"))
    .slice(0, 5)

  const categorySplit = input.categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    count: active.filter((a) => svc.get(a.serviceId)?.categoryId === c.id).length,
  }))

  return {
    total: appts.length,
    byStatus,
    collectedCents,
    expectedCents,
    averageTicketCents: completed.length > 0 ? Math.round(completedTotal / completed.length) : null,
    completedCount: completed.length,
    newClients: input.clients.filter((c) => inRange(c.createdAt)).length,
    bookedMinutes: Math.round(booked),
    availableMinutes: available,
    occupancy: available > 0 ? booked / available : null,
    popular,
    categorySplit,
  }
}
