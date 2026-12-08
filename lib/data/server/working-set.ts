import "server-only"
import type { PostgrestError } from "@supabase/supabase-js"
import type { getAdminClient } from "@/lib/supabase/admin"
import type { DemoDatabase, ID } from "@/types/domain"
import { DomainError } from "@/mocks/repositories/appointment-ops"
import * as m from "../mappers"

type Admin = ReturnType<typeof getAdminClient>

/** A slice of the database shaped like the demo DB, so the pure domain operations run unchanged. */
export type WorkingSet = DemoDatabase & {
  timeZone: string
  /** Raw `updated_at` of every loaded appointment: writes only apply if the row is unchanged. */
  appointmentVersions: Record<ID, string>
}

const DAY = 24 * 60 * 60 * 1000

export interface WorkingSetQuery {
  /** Time windows whose neighbouring appointments and blocks matter for availability. */
  windows?: { start: string; end: string }[]
  appointmentIds?: ID[]
  clientIds?: ID[]
  /** Loads the client with this phone, so new bookings reuse existing clients. */
  phone?: string
  /** Reserve the next folio number (only when creating an appointment). */
  reserveFolio?: boolean
}

type Response = { data: unknown; error: PostgrestError | null }
/** The data of the successful branch (keeps `| null` only for maybeSingle()). */
type Ok<R extends Response> = Extract<R, { error: null }>["data"]

export function check<R extends Response>(result: R): Ok<R> {
  if (result.error) throw result.error
  return result.data as Ok<R>
}

export async function loadWorkingSet(admin: Admin, q: WorkingSetQuery): Promise<WorkingSet> {
  const [settingsRow, categories, services, professionals, resources] = await Promise.all([
    admin.from("settings").select("data").eq("id", 1).single().then(check),
    admin.from("service_categories").select("*").then(check),
    admin.from("services").select("*").then(check),
    admin.from("professionals").select("*").then(check),
    admin.from("resources").select("*").then(check),
  ])
  const settings = m.toSettings(settingsRow)

  const appointmentRows = new Map<ID, Parameters<typeof m.toAppointment>[0]>()
  const blockRows = new Map<ID, Parameters<typeof m.toTimeBlock>[0]>()
  // Buffers, cleanup and travel never exceed a day, so ±1 day covers every possible overlap.
  for (const w of q.windows ?? []) {
    const from = new Date(new Date(w.start).getTime() - DAY).toISOString()
    const to = new Date(new Date(w.end).getTime() + DAY).toISOString()
    const [apts, blocks] = await Promise.all([
      admin.from("appointments").select("*").lt("start_at", to).gt("end_at", from).then(check),
      admin.from("time_blocks").select("*").lt("start_at", to).gt("end_at", from).then(check),
    ])
    apts.forEach((r) => appointmentRows.set(r.id, r))
    blocks.forEach((r) => blockRows.set(r.id, r))
  }
  if (q.appointmentIds?.length) {
    check(await admin.from("appointments").select("*").in("id", q.appointmentIds)).forEach((r) => appointmentRows.set(r.id, r))
  }

  const clientIds = new Set(q.clientIds ?? [])
  appointmentRows.forEach((a) => {
    if (q.appointmentIds?.includes(a.id)) clientIds.add(a.client_id)
  })
  const clientRows = new Map<ID, Parameters<typeof m.toClient>[0]>()
  if (clientIds.size) {
    check(await admin.from("clients").select("*").in("id", [...clientIds])).forEach((r) => clientRows.set(r.id, r))
  }
  const digits = q.phone?.replace(/\D/g, "")
  if (digits) {
    check(await admin.from("clients").select("*").eq("phone_digits", digits)).forEach((r) => clientRows.set(r.id, r))
  }

  const payments = q.appointmentIds?.length
    ? check(await admin.from("payments").select("*").in("appointment_id", q.appointmentIds)).map(m.toPayment)
    : []

  let folio = 0
  if (q.reserveFolio) {
    const next = check(await admin.rpc("next_appointment_folio"))
    folio = Number(next) - 1
  }

  return {
    schemaVersion: 1,
    seededAt: "",
    settings,
    categories: categories.map(m.toCategory),
    services: services.map(m.toService),
    professionals: professionals.map(m.toProfessional),
    resources: resources.map(m.toResource),
    clients: [...clientRows.values()].map(m.toClient),
    appointments: [...appointmentRows.values()].map(m.toAppointment),
    timeBlocks: [...blockRows.values()].map(m.toTimeBlock),
    payments,
    counters: { folio },
    timeZone: settings.timeZone,
    appointmentVersions: Object.fromEntries([...appointmentRows.values()].map((r) => [r.id, r.updated_at])),
  }
}

type Persisted = "clients" | "appointments" | "payments"

/** Rows that are new or changed after a domain operation. */
export function diff<K extends Persisted>(before: WorkingSet, after: WorkingSet, key: K): { created: DemoDatabase[K]; changed: DemoDatabase[K] } {
  const previous = new Map((before[key] as { id: ID }[]).map((x) => [x.id, JSON.stringify(x)]))
  const created = (after[key] as { id: ID }[]).filter((x) => !previous.has(x.id))
  const changed = (after[key] as { id: ID }[]).filter((x) => previous.has(x.id) && previous.get(x.id) !== JSON.stringify(x))
  return { created, changed } as unknown as { created: DemoDatabase[K]; changed: DemoDatabase[K] }
}

/** Postgres errors that carry a business meaning for the person using the app. */
export function toDomainError(error: unknown): DomainError | null {
  const e = error as Partial<PostgrestError> | null
  if (!e || typeof e.code !== "string") return null
  if (e.code === "23P01") {
    return new DomainError("Ese horario acaba de ocuparse por otra cita. Elige otro horario.")
  }
  if (e.code === "23505" && e.message?.includes("clients_phone_digits_key")) {
    return new DomainError("Ya existe un cliente con ese teléfono.")
  }
  if (e.code === "23514") return new DomainError("Algún dato no es válido. Revisa el formulario.")
  return null
}

const STALE_APPOINTMENT = "La cita cambió mientras la editabas. Recarga e inténtalo de nuevo."

/**
 * Writes the result of a domain operation. Clients go first (appointments reference
 * them), then payments, then appointments. A changed appointment is only written if
 * nobody else changed it since it was loaded. If any appointment write is rejected,
 * the new payments and clients are removed so a failed operation leaves no trace.
 */
export async function persist(admin: Admin, before: WorkingSet, after: WorkingSet) {
  const clients = diff(before, after, "clients")
  const appointments = diff(before, after, "appointments")
  const payments = diff(before, after, "payments")

  // New rows use INSERT (never upsert) so an id collision fails instead of overwriting.
  const newClients = clients.created.map(m.fromClient)
  if (newClients.length) check(await admin.from("clients").insert(newClients))
  if (clients.changed.length) check(await admin.from("clients").upsert(clients.changed.map(m.fromClient)))

  const newPayments = payments.created.map(m.fromPayment)
  const rollback = async () => {
    if (newPayments.length) await admin.from("payments").delete().in("id", newPayments.map((p) => p.id!))
    if (newClients.length) await admin.from("clients").delete().in("id", newClients.map((c) => c.id!))
  }
  try {
    if (newPayments.length) check(await admin.from("payments").insert(newPayments))
    if (appointments.created.length) check(await admin.from("appointments").insert(appointments.created.map(m.fromAppointment)))
    for (const appointment of appointments.changed) {
      const updated = check(
        await admin
          .from("appointments")
          .update(m.fromAppointment(appointment))
          .eq("id", appointment.id)
          .eq("updated_at", before.appointmentVersions[appointment.id])
          .select("id"),
      )
      if (!updated.length) throw new DomainError(STALE_APPOINTMENT)
    }
  } catch (error) {
    await rollback()
    throw error
  }
}
