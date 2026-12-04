import "server-only"
import { getAdminClient } from "@/lib/supabase/admin"
import {
  changeStatusIn,
  createAppointmentIn,
  DomainError,
  registerPaymentIn,
  rescheduleIn,
  updateAppointmentIn,
  type AppointmentInput,
  type PaymentInput,
  type RescheduleInput,
} from "@/mocks/repositories/appointment-ops"
import type { Appointment, AppointmentStatus, ID, Payment } from "@/types/domain"
import * as m from "../mappers"
import { check, loadWorkingSet, persist, type WorkingSet } from "./working-set"

const MINUTE = 60_000

const windowOf = (start: string, durationMin: number) => ({
  start,
  end: new Date(new Date(start).getTime() + durationMin * MINUTE).toISOString(),
})

async function findByBookingKey(bookingKey: string): Promise<Appointment | null> {
  const row = check(await getAdminClient().from("appointments").select("*").eq("booking_key", bookingKey).maybeSingle())
  return row ? m.toAppointment(row) : null
}

/** Loads one appointment (and its neighbourhood) for an operation over it. */
async function loadAround(id: ID, extra: { start: string; end: string }[] = []) {
  const admin = getAdminClient()
  const row = check(await admin.from("appointments").select("start_at, end_at").eq("id", id).maybeSingle())
  if (!row) throw new DomainError("La cita no existe.")
  const ws = await loadWorkingSet(admin, {
    appointmentIds: [id],
    windows: [{ start: row.start_at, end: row.end_at }, ...extra],
  })
  const current = ws.appointments.find((a) => a.id === id)!
  return { admin, ws, current }
}

async function commit<T>(ws: WorkingSet, run: (ws: WorkingSet) => T): Promise<T> {
  const before = structuredClone(ws)
  const result = run(ws)
  await persist(getAdminClient(), before, ws)
  return result
}

/**
 * Creates an appointment with every domain rule re-validated on the server.
 * Idempotent per booking key: a retried or double-submitted booking returns the
 * appointment that already exists instead of creating a second one.
 */
export async function createAppointment(input: AppointmentInput): Promise<Appointment> {
  return (await createAppointmentWithOutcome(input)).appointment
}

/** Identify the request that actually inserted the booking before sending non-idempotent notifications. */
export async function createAppointmentWithOutcome(input: AppointmentInput): Promise<{ appointment: Appointment; created: boolean }> {
  if (input.bookingKey) {
    const existing = await findByBookingKey(input.bookingKey)
    if (existing) return { appointment: existing, created: false }
  }
  const ws = await loadWorkingSet(getAdminClient(), {
    windows: [windowOf(input.start, input.durationMin)],
    clientIds: input.client.mode === "existing" ? [input.client.clientId] : [],
    phone: input.client.mode === "new" ? input.client.phone : undefined,
    reserveFolio: true,
  })
  try {
    const appointment = await commit(ws, (db) => createAppointmentIn(db, input, new Date()))
    return { appointment, created: true }
  } catch (error) {
    // Lost a race against the same booking key: return the winner.
    const e = error as { code?: string; message?: string }
    if (input.bookingKey && e.code === "23505" && e.message?.includes("booking_key")) {
      const existing = await findByBookingKey(input.bookingKey)
      if (existing) return { appointment: existing, created: false }
    }
    throw error
  }
}

export async function currentAppointment(id: ID): Promise<Appointment> {
  const row = check(await getAdminClient().from("appointments").select("*").eq("id", id).maybeSingle())
  if (!row) throw new DomainError("La cita no existe.")
  return m.toAppointment(row)
}

export async function updateAppointment(id: ID, input: AppointmentInput): Promise<Appointment> {
  const { ws } = await loadAround(id, [windowOf(input.start, input.durationMin)])
  if (input.client.mode === "existing" && !ws.clients.some((c) => c.id === (input.client as { clientId: ID }).clientId)) {
    const extra = await loadWorkingSet(getAdminClient(), { clientIds: [input.client.clientId] })
    ws.clients.push(...extra.clients)
  }
  if (input.client.mode === "new") {
    const extra = await loadWorkingSet(getAdminClient(), { phone: input.client.phone })
    ws.clients.push(...extra.clients.filter((c) => !ws.clients.some((x) => x.id === c.id)))
  }
  return commit(ws, (db) => updateAppointmentIn(db, id, input, new Date()))
}

export async function rescheduleAppointment(id: ID, input: RescheduleInput): Promise<Appointment> {
  const { ws } = await loadAround(id, [windowOf(input.start, input.durationMin)])
  return commit(ws, (db) => rescheduleIn(db, id, input, new Date()))
}

export async function changeAppointmentStatus(id: ID, to: AppointmentStatus, note: string): Promise<Appointment> {
  const { ws } = await loadAround(id)
  return commit(ws, (db) => changeStatusIn(db, id, to, note, new Date()))
}

export async function registerPayment(input: PaymentInput): Promise<Payment> {
  const { ws } = await loadAround(input.appointmentId)
  const duplicate = ws.payments.find((p) => p.idempotencyKey === input.idempotencyKey)
  if (duplicate) return duplicate
  return commit(ws, (db) => registerPaymentIn(db, input, new Date()))
}
