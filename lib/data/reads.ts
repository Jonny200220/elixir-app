"use client"

/**
 * Browser reads under RLS: an admin sees everything; a worker only receives their own
 * appointments, the clients they attend and the payments of their appointments.
 */
import type { PostgrestError } from "@supabase/supabase-js"
import { getBrowserClient } from "@/lib/supabase/client"
import type { ID } from "@/types/domain"
import * as m from "./mappers"

export interface AppointmentRange {
  from?: string
  to?: string
}

type Response = { data: unknown; error: PostgrestError | null }
type Ok<R extends Response> = Extract<R, { error: null }>["data"]

function unwrap<R extends Response>(result: R): Ok<R> {
  if (result.error) throw new Error("No se pudieron cargar los datos. Revisa tu conexión e inténtalo de nuevo.")
  return result.data as Ok<R>
}

const db = () => getBrowserClient()

export const reads = {
  settings: async () => {
    const row = unwrap(await db().from("settings").select("data").eq("id", 1).maybeSingle())
    if (!row) throw new Error("Falta la configuración del negocio. Ejecuta la semilla de la base de datos.")
    return m.toSettings(row)
  },
  settingsMeta: async () => {
    const row = unwrap(await db().from("settings").select("updated_at").eq("id", 1).maybeSingle())
    return { updatedAt: row?.updated_at ?? null }
  },
  categories: async () => unwrap(await db().from("service_categories").select("*").order("name")).map(m.toCategory),
  services: async () => unwrap(await db().from("services").select("*").order("name")).map(m.toService),
  professionals: async () => unwrap(await db().from("professionals").select("*").order("name")).map(m.toProfessional),
  resources: async () => unwrap(await db().from("resources").select("*").order("name")).map(m.toResource),
  clients: async () => unwrap(await db().from("clients").select("*").order("first_name")).map(m.toClient),
  client: async (id: ID) => {
    const row = unwrap(await db().from("clients").select("*").eq("id", id).maybeSingle())
    return row ? m.toClient(row) : null
  },
  timeBlocks: async () => unwrap(await db().from("time_blocks").select("*").order("start_at")).map(m.toTimeBlock),
  appointments: async (range: AppointmentRange = {}) => {
    let q = db().from("appointments").select("*").order("start_at")
    if (range.from) q = q.gt("end_at", range.from)
    if (range.to) q = q.lt("start_at", range.to)
    return unwrap(await q).map(m.toAppointment)
  },
  appointment: async (id: ID) => {
    const row = unwrap(await db().from("appointments").select("*").eq("id", id).maybeSingle())
    return row ? m.toAppointment(row) : null
  },
  appointmentByFolio: async (folio: string) => {
    const row = unwrap(await db().from("appointments").select("*").eq("folio", folio).maybeSingle())
    return row ? m.toAppointment(row) : null
  },
  payments: async (filter: { appointmentId?: ID; clientId?: ID } = {}) => {
    let q = db().from("payments").select("*").order("created_at")
    if (filter.appointmentId) q = q.eq("appointment_id", filter.appointmentId)
    if (filter.clientId) q = q.eq("client_id", filter.clientId)
    return unwrap(await q).map(m.toPayment)
  },
}
