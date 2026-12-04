"use client"

/**
 * Data API used by the studio UI. Same surface as the former local repositories
 * (mocks/repositories): reads go to Supabase under RLS, writes go through Server
 * Actions. Failed actions are rethrown as DomainError so existing error handling
 * (toasts, inline conflicts) keeps working.
 */
import { DomainError, type AppointmentInput, type PaymentInput, type RescheduleInput } from "@/mocks/repositories/appointment-ops"
import type { AppointmentStatus, BusinessSettings, Client, ID, Professional, Resource, Service, TimeBlock } from "@/types/domain"
import * as actions from "./actions"
import { reads, type AppointmentRange } from "./reads"
import type { ActionResult } from "./result"

export { DomainError }
export type { AppointmentInput, AppointmentRange, PaymentInput, RescheduleInput }

async function unwrap<T>(pending: Promise<ActionResult<T>>): Promise<T> {
  const result = await pending
  if (!result.ok) throw new DomainError(result.error, result.conflicts ?? [])
  return result.data
}

export const api = {
  settings: {
    get: reads.settings,
    update: (patch: Partial<BusinessSettings>) => unwrap(actions.updateSettingsAction(patch)),
    meta: reads.settingsMeta,
  },

  categories: { list: reads.categories },

  services: {
    list: reads.services,
    getById: async (id: ID) => (await reads.services()).find((s) => s.id === id) ?? null,
    create: (input: Omit<Service, "id">) => unwrap(actions.createServiceAction(input)),
    update: (id: ID, patch: Partial<Omit<Service, "id">>) => unwrap(actions.updateServiceAction(id, patch)),
    duplicate: (id: ID) => unwrap(actions.duplicateServiceAction(id)),
  },

  professionals: {
    list: reads.professionals,
    getById: async (id: ID) => (await reads.professionals()).find((p) => p.id === id) ?? null,
    create: (input: Omit<Professional, "id">) => unwrap(actions.createProfessionalAction(input)),
    update: (id: ID, patch: Partial<Omit<Professional, "id">>) => unwrap(actions.updateProfessionalAction(id, patch)),
  },

  resources: {
    list: reads.resources,
    getById: async (id: ID) => (await reads.resources()).find((r) => r.id === id) ?? null,
    create: (input: Omit<Resource, "id">) => unwrap(actions.createResourceAction(input)),
    update: (id: ID, patch: Partial<Omit<Resource, "id">>) => unwrap(actions.updateResourceAction(id, patch)),
  },

  clients: {
    list: reads.clients,
    getById: reads.client,
    create: (input: Pick<Client, "firstName" | "lastName" | "phone"> & Partial<Client>) => unwrap(actions.createClientAction(input)),
    update: (id: ID, patch: Partial<Omit<Client, "id">>) => unwrap(actions.updateClientAction(id, patch)),
  },

  timeBlocks: {
    list: reads.timeBlocks,
    create: (input: Omit<TimeBlock, "id" | "createdAt">) => unwrap(actions.createTimeBlockAction(input)),
    remove: (id: ID) => unwrap(actions.removeTimeBlockAction(id)),
  },

  appointments: {
    list: reads.appointments,
    getById: reads.appointment,
    getByFolio: reads.appointmentByFolio,
    create: (input: AppointmentInput) => unwrap(actions.createAppointmentAction(input)),
    update: (id: ID, input: AppointmentInput) => unwrap(actions.updateAppointmentAction(id, input)),
    reschedule: (id: ID, input: RescheduleInput) => unwrap(actions.rescheduleAppointmentAction(id, input)),
    changeStatus: (id: ID, to: AppointmentStatus, note = "") => unwrap(actions.changeAppointmentStatusAction(id, to, note)),
  },

  payments: {
    list: reads.payments,
    register: (input: PaymentInput) => unwrap(actions.registerPaymentAction(input)),
  },

  /**
   * Everything the availability engine needs, for live previews in the studio.
   * Workers only receive their own appointments (RLS); the server re-validates
   * every write against the full agenda.
   */
  availabilitySnapshot: async () => {
    const [services, professionals, resources, appointments, timeBlocks, settings] = await Promise.all([
      reads.services(),
      reads.professionals(),
      reads.resources(),
      reads.appointments(),
      reads.timeBlocks(),
      reads.settings(),
    ])
    return { services, professionals, resources, appointments, timeBlocks, settings, timeZone: settings.timeZone }
  },
}

export type Api = typeof api
