import type { Appointment, AppointmentStatus, Cents, ID, Payment } from "@/types/domain"
import { paidAmount } from "@/lib/domain/payments"

export interface ClientStats {
  /** Completed appointments. */
  visits: number
  lastVisit: string | null
  nextAppointment: string | null
  totalSpentCents: Cents
  cancelled: number
  noShows: number
}

const CLOSED: AppointmentStatus[] = ["completed", "cancelled", "no_show"]

export const isUpcoming = (a: Appointment, now: Date) => !CLOSED.includes(a.status) && new Date(a.end) > now

export const emptyStats = (): ClientStats => ({
  visits: 0,
  lastVisit: null,
  nextAppointment: null,
  totalSpentCents: 0,
  cancelled: 0,
  noShows: 0,
})

/** Derives CRM stats from appointments and payments; nothing here is stored. */
export function computeClientStats(appointments: Appointment[], payments: Payment[], now: Date): Map<ID, ClientStats> {
  const stats = new Map<ID, ClientStats>()
  const get = (id: ID) => {
    let s = stats.get(id)
    if (!s) {
      s = emptyStats()
      stats.set(id, s)
    }
    return s
  }
  for (const a of appointments) {
    const s = get(a.clientId)
    if (a.status === "completed") {
      s.visits += 1
      if (!s.lastVisit || a.start > s.lastVisit) s.lastVisit = a.start
    } else if (a.status === "cancelled") s.cancelled += 1
    else if (a.status === "no_show") s.noShows += 1
    if (isUpcoming(a, now) && (!s.nextAppointment || a.start < s.nextAppointment)) s.nextAppointment = a.start
  }
  const byClient = new Map<ID, Payment[]>()
  for (const p of payments) byClient.set(p.clientId, [...(byClient.get(p.clientId) ?? []), p])
  for (const [clientId, list] of byClient) get(clientId).totalSpentCents = paidAmount(list)
  return stats
}

/** Outstanding balance of an appointment: total minus net payments, never negative. Cancelled ones owe nothing. */
export function appointmentBalance(a: Appointment, payments: Payment[]): Cents {
  if (a.status === "cancelled" || a.status === "no_show") return 0
  return Math.max(0, a.pricing.totalCents - paidAmount(payments.filter((p) => p.appointmentId === a.id)))
}
