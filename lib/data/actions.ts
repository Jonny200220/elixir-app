"use server"

/**
 * Studio writes. Every action authenticates the caller, authorizes by role
 * (lib/auth/permissions.ts), then writes with the server-only client.
 * Admin: everything. Worker: only their own appointments, time and attended clients.
 */
import { requireStaff } from "@/lib/auth/staff"
import { canManageCatalog, canManageTimeBlock, canTouchAppointment, isAdmin, type Staff } from "@/lib/auth/permissions"
import { getAdminClient } from "@/lib/supabase/admin"
import { DomainError, type AppointmentInput, type PaymentInput, type RescheduleInput } from "@/mocks/repositories/appointment-ops"
import { emptyAesthetic } from "@/mocks/seed"
import type {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  Client,
  ID,
  Payment,
  Professional,
  Resource,
  Service,
  TimeBlock,
} from "@/types/domain"
import * as m from "./mappers"
import type { ActionResult } from "./result"
import * as apts from "./server/appointments"
import { forbid, newId, runAction } from "./server/run"
import { check } from "./server/working-set"

const ADMIN_ONLY = "Solo la administración puede modificar esta sección."
const OWN_AGENDA = "Solo puedes gestionar citas de tu propia agenda."
const OWN_CLIENTS = "Ese cliente no está en tu agenda. Pide a administración que agende la cita."

/** A worker may only book clients they already attend, or a phone number no client has yet. */
async function assertCanUseClient(staff: Staff, ref: AppointmentInput["client"]) {
  if (isAdmin(staff)) return
  let clientId = ref.mode === "existing" ? ref.clientId : null
  if (ref.mode === "new") {
    const digits = ref.phone.replace(/\D/g, "")
    clientId = check(await getAdminClient().from("clients").select("id").eq("phone_digits", digits).maybeSingle())?.id ?? null
  }
  if (clientId) forbid(await attends(staff, clientId), OWN_CLIENTS)
}

async function requireAdmin(): Promise<Staff> {
  const staff = await requireStaff()
  forbid(canManageCatalog(staff), ADMIN_ONLY)
  return staff
}

// ---------------------------------------------------------------------------
// Appointments and payments
// ---------------------------------------------------------------------------

export async function createAppointmentAction(input: AppointmentInput): Promise<ActionResult<Appointment>> {
  return runAction(async () => {
    const staff = await requireStaff()
    forbid(canTouchAppointment(staff, [input.professionalId]), OWN_AGENDA)
    await assertCanUseClient(staff, input.client)
    return apts.createAppointment(input)
  })
}

export async function updateAppointmentAction(id: ID, input: AppointmentInput): Promise<ActionResult<Appointment>> {
  return runAction(async () => {
    const staff = await requireStaff()
    const current = await apts.currentAppointment(id)
    forbid(canTouchAppointment(staff, [current.professionalId, input.professionalId]), OWN_AGENDA)
    await assertCanUseClient(staff, input.client)
    return apts.updateAppointment(id, input)
  })
}

export async function rescheduleAppointmentAction(id: ID, input: RescheduleInput): Promise<ActionResult<Appointment>> {
  return runAction(async () => {
    const staff = await requireStaff()
    const current = await apts.currentAppointment(id)
    forbid(canTouchAppointment(staff, [current.professionalId, input.professionalId ?? current.professionalId]), OWN_AGENDA)
    return apts.rescheduleAppointment(id, input)
  })
}

export async function changeAppointmentStatusAction(id: ID, to: AppointmentStatus, note: string): Promise<ActionResult<Appointment>> {
  return runAction(async () => {
    const staff = await requireStaff()
    const current = await apts.currentAppointment(id)
    forbid(canTouchAppointment(staff, [current.professionalId]), OWN_AGENDA)
    return apts.changeAppointmentStatus(id, to, note)
  })
}

export async function registerPaymentAction(input: PaymentInput): Promise<ActionResult<Payment>> {
  return runAction(async () => {
    const staff = await requireStaff()
    const current = await apts.currentAppointment(input.appointmentId)
    forbid(canTouchAppointment(staff, [current.professionalId]), OWN_AGENDA)
    return apts.registerPayment(input)
  })
}

// ---------------------------------------------------------------------------
// Time blocks
// ---------------------------------------------------------------------------

export async function createTimeBlockAction(input: Omit<TimeBlock, "id" | "createdAt">): Promise<ActionResult<TimeBlock>> {
  return runAction(async () => {
    const staff = await requireStaff()
    forbid(canManageTimeBlock(staff, input), "Solo puedes bloquear tu propio horario.")
    if (new Date(input.end) <= new Date(input.start)) throw new DomainError("La hora de fin debe ser posterior al inicio.")
    const block: TimeBlock = { ...input, id: newId("blk"), createdAt: new Date().toISOString() }
    const row = check(await getAdminClient().from("time_blocks").insert(m.fromTimeBlock(block)).select().single())
    return m.toTimeBlock(row)
  })
}

export async function removeTimeBlockAction(id: ID): Promise<ActionResult<ID>> {
  return runAction(async () => {
    const staff = await requireStaff()
    const admin = getAdminClient()
    const row = check(await admin.from("time_blocks").select("*").eq("id", id).maybeSingle())
    if (!row) return id
    forbid(canManageTimeBlock(staff, { professionalId: row.professional_id, resourceId: row.resource_id }), "Solo puedes quitar bloqueos de tu propio horario.")
    check(await admin.from("time_blocks").delete().eq("id", id))
    return id
  })
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------

async function attends(staff: Staff, clientId: ID): Promise<boolean> {
  if (isAdmin(staff)) return true
  const { count } = await getAdminClient()
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("client_id", clientId)
    .eq("professional_id", staff.professionalId!)
  return (count ?? 0) > 0
}

export async function createClientAction(
  input: Pick<Client, "firstName" | "lastName" | "phone"> & Partial<Client>,
): Promise<ActionResult<Client>> {
  return runAction(async () => {
    await requireStaff()
    if (input.phone.replace(/\D/g, "").length < 10) throw new DomainError("El teléfono debe tener al menos 10 dígitos.")
    const client: Client = {
      addresses: [],
      tags: [],
      notes: "",
      preferences: "",
      aesthetic: emptyAesthetic(),
      active: true,
      createdAt: new Date().toISOString(),
      ...input,
      id: newId("cli"),
    }
    const row = check(await getAdminClient().from("clients").insert(m.fromClient(client)).select().single())
    return m.toClient(row)
  })
}

export async function updateClientAction(id: ID, patch: Partial<Omit<Client, "id">>): Promise<ActionResult<Client>> {
  return runAction(async () => {
    const staff = await requireStaff()
    forbid(await attends(staff, id), "Solo puedes editar clientes que atiendes.")
    const admin = getAdminClient()
    const row = check(await admin.from("clients").select("*").eq("id", id).maybeSingle())
    if (!row) throw new DomainError("El registro no existe.")
    const next = { ...m.toClient(row), ...patch, id }
    return m.toClient(check(await admin.from("clients").update(m.fromClient(next)).eq("id", id).select().single()))
  })
}

// ---------------------------------------------------------------------------
// Catalog, team, resources and settings (admin only)
// ---------------------------------------------------------------------------

export async function updateSettingsAction(patch: Partial<BusinessSettings>): Promise<ActionResult<BusinessSettings>> {
  return runAction(async () => {
    await requireAdmin()
    const admin = getAdminClient()
    const current = m.toSettings(check(await admin.from("settings").select("data").eq("id", 1).single()))
    const next = { ...current, ...patch }
    check(await admin.from("settings").update({ data: next as never, updated_at: new Date().toISOString() }).eq("id", 1))
    return next
  })
}

export async function createServiceAction(input: Omit<Service, "id">): Promise<ActionResult<Service>> {
  return runAction(async () => {
    await requireAdmin()
    const row = check(await getAdminClient().from("services").insert(m.fromService({ ...input, id: newId("svc") })).select().single())
    return m.toService(row)
  })
}

export async function updateServiceAction(id: ID, patch: Partial<Omit<Service, "id">>): Promise<ActionResult<Service>> {
  return runAction(async () => {
    await requireAdmin()
    const admin = getAdminClient()
    const row = check(await admin.from("services").select("*").eq("id", id).maybeSingle())
    if (!row) throw new DomainError("El registro no existe.")
    const next = { ...m.toService(row), ...patch, id }
    return m.toService(check(await admin.from("services").update(m.fromService(next)).eq("id", id).select().single()))
  })
}

export async function duplicateServiceAction(id: ID): Promise<ActionResult<Service>> {
  return runAction(async () => {
    await requireAdmin()
    const admin = getAdminClient()
    const row = check(await admin.from("services").select("*").eq("id", id).maybeSingle())
    if (!row) throw new DomainError("El tratamiento no existe.")
    const source = m.toService(row)
    const copy: Service = {
      ...source,
      id: newId("svc"),
      name: `${source.name} (copia)`,
      active: false,
      publicVisible: false,
      verified: false,
    }
    return m.toService(check(await admin.from("services").insert(m.fromService(copy)).select().single()))
  })
}

export async function createProfessionalAction(input: Omit<Professional, "id">): Promise<ActionResult<Professional>> {
  return runAction(async () => {
    await requireAdmin()
    const row = check(await getAdminClient().from("professionals").insert(m.fromProfessional({ ...input, id: newId("pro") })).select().single())
    return m.toProfessional(row)
  })
}

export async function updateProfessionalAction(id: ID, patch: Partial<Omit<Professional, "id">>): Promise<ActionResult<Professional>> {
  return runAction(async () => {
    await requireAdmin()
    const admin = getAdminClient()
    const row = check(await admin.from("professionals").select("*").eq("id", id).maybeSingle())
    if (!row) throw new DomainError("El registro no existe.")
    const next = { ...m.toProfessional(row), ...patch, id }
    return m.toProfessional(check(await admin.from("professionals").update(m.fromProfessional(next)).eq("id", id).select().single()))
  })
}

export async function createResourceAction(input: Omit<Resource, "id">): Promise<ActionResult<Resource>> {
  return runAction(async () => {
    await requireAdmin()
    const row = check(await getAdminClient().from("resources").insert(m.fromResource({ ...input, id: newId("res") })).select().single())
    return m.toResource(row)
  })
}

export async function updateResourceAction(id: ID, patch: Partial<Omit<Resource, "id">>): Promise<ActionResult<Resource>> {
  return runAction(async () => {
    await requireAdmin()
    const admin = getAdminClient()
    const row = check(await admin.from("resources").select("*").eq("id", id).maybeSingle())
    if (!row) throw new DomainError("El registro no existe.")
    const next = { ...m.toResource(row), ...patch, id }
    return m.toResource(check(await admin.from("resources").update(m.fromResource(next)).eq("id", id).select().single()))
  })
}
