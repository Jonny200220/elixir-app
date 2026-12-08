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

const PAGE = 1000

/**
 * PostgREST caps every response (max_rows, 1000 by default), so lists that grow are
 * read page by page until an empty page; ordering ends on `id` to keep pages stable.
 */
async function readAll<R extends Response>(page: (from: number, to: number) => PromiseLike<R>): Promise<Ok<R>> {
  const rows: unknown[] = []
  for (;;) {
    const batch = unwrap(await page(rows.length, rows.length + PAGE - 1)) as unknown[]
    if (!batch.length) return rows as Ok<R>
    rows.push(...batch)
  }
}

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
  clients: async () =>
    (await readAll((from, to) => db().from("clients").select("*").order("first_name").order("id").range(from, to))).map(m.toClient),
  client: async (id: ID) => {
    const row = unwrap(await db().from("clients").select("*").eq("id", id).maybeSingle())
    return row ? m.toClient(row) : null
  },
  timeBlocks: async () =>
    (await readAll((from, to) => db().from("time_blocks").select("*").order("start_at").order("id").range(from, to))).map(m.toTimeBlock),
  appointments: async (range: AppointmentRange = {}) => {
    const rows = await readAll((from, to) => {
      let q = db().from("appointments").select("*").order("start_at").order("id")
      if (range.from) q = q.gt("end_at", range.from)
      if (range.to) q = q.lt("start_at", range.to)
      return q.range(from, to)
    })
    return rows.map(m.toAppointment)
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
    const rows = await readAll((from, to) => {
      let q = db().from("payments").select("*").order("created_at").order("id")
      if (filter.appointmentId) q = q.eq("appointment_id", filter.appointmentId)
      if (filter.clientId) q = q.eq("client_id", filter.clientId)
      return q.range(from, to)
    })
    return rows.map(m.toPayment)
  },
}
