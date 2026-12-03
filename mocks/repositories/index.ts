/**
 * Async, typed repositories over the local demo database. Their signatures mirror what
 * an HTTP client would expose, so they can be swapped for real endpoints later.
 */
import type {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  Client,
  CollectionKey,
  DemoDatabase,
  ID,
  Payment,
  Professional,
  Resource,
  Service,
  ServiceCategory,
  TimeBlock,
} from "@/types/domain"
import { newId, query, resetDemoData, transact } from "../db"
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
} from "./appointment-ops"
import { emptyAesthetic } from "../seed"

export { DomainError }
export type { AppointmentInput, PaymentInput, RescheduleInput }

type Entity = { id: ID }

interface CrudRepository<T extends Entity> {
  list(): Promise<T[]>
  getById(id: ID): Promise<T | null>
  create(input: Omit<T, "id">): Promise<T>
  update(id: ID, patch: Partial<Omit<T, "id">>): Promise<T>
}

function crud<K extends CollectionKey, T extends DemoDatabase[K][number] & Entity>(key: K, prefix: string): CrudRepository<T> {
  const items = (db: DemoDatabase) => db[key] as unknown as T[]
  return {
    list: () => query((db) => items(db)),
    getById: (id) => query((db) => items(db).find((x) => x.id === id) ?? null),
    create: (input) =>
      transact((db) => {
        const entity = { ...input, id: newId(prefix) } as T
        items(db).push(entity)
        return entity
      }),
    update: (id, patch) =>
      transact((db) => {
        const entity = items(db).find((x) => x.id === id)
        if (!entity) throw new DomainError("El registro no existe.")
        Object.assign(entity, patch, { id })
        return entity
      }),
  }
}

export interface AppointmentRange {
  from?: string
  to?: string
}

const servicesRepo = crud<"services", Service>("services", "svc")
const professionalsRepo = crud<"professionals", Professional>("professionals", "pro")
const resourcesRepo = crud<"resources", Resource>("resources", "res")
const clientsRepo = crud<"clients", Client>("clients", "cli")

export const api = {
  settings: {
    get: () => query((db) => db.settings),
    update: (patch: Partial<BusinessSettings>) =>
      transact((db) => {
        db.settings = { ...db.settings, ...patch }
        return db.settings
      }),
    resetDemo: () => resetDemoData(),
    meta: () => query((db) => ({ seededAt: db.seededAt, schemaVersion: db.schemaVersion })),
  },

  categories: {
    list: (): Promise<ServiceCategory[]> => query((db) => db.categories),
  },

  services: {
    ...servicesRepo,
    duplicate: (id: ID) =>
      transact((db) => {
        const source = db.services.find((s) => s.id === id)
        if (!source) throw new DomainError("El tratamiento no existe.")
        const copy: Service = {
          ...structuredClone(source),
          id: newId("svc"),
          name: `${source.name} (copia)`,
          active: false,
          publicVisible: false,
          verified: false,
        }
        db.services.push(copy)
        return copy
      }),
  },

  professionals: professionalsRepo,
  resources: resourcesRepo,

  clients: {
    ...clientsRepo,
    create: (input: Pick<Client, "firstName" | "lastName" | "phone"> & Partial<Client>) =>
      transact((db) => {
        const digits = input.phone.replace(/\D/g, "")
        if (digits.length < 10) throw new DomainError("El teléfono debe tener al menos 10 dígitos.")
        if (db.clients.some((c) => c.phone.replace(/\D/g, "") === digits)) {
          throw new DomainError("Ya existe un cliente con ese teléfono.")
        }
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
        db.clients.push(client)
        return client
      }),
  },

  timeBlocks: {
    list: (): Promise<TimeBlock[]> => query((db) => db.timeBlocks),
    create: (input: Omit<TimeBlock, "id" | "createdAt">) =>
      transact((db) => {
        if (new Date(input.end) <= new Date(input.start)) throw new DomainError("La hora de fin debe ser posterior al inicio.")
        const block: TimeBlock = { ...input, id: newId("blk"), createdAt: new Date().toISOString() }
        db.timeBlocks.push(block)
        return block
      }),
    remove: (id: ID) =>
      transact((db) => {
        db.timeBlocks = db.timeBlocks.filter((b) => b.id !== id)
        return id
      }),
  },

  appointments: {
    list: (range: AppointmentRange = {}): Promise<Appointment[]> =>
      query((db) =>
        db.appointments.filter((a) => (!range.from || a.end > range.from) && (!range.to || a.start < range.to)),
      ),
    getById: (id: ID) => query((db) => db.appointments.find((a) => a.id === id) ?? null),
    getByFolio: (folio: string) => query((db) => db.appointments.find((a) => a.folio === folio) ?? null),
    create: (input: AppointmentInput) => transact((db) => createAppointmentIn(db, input, new Date())),
    update: (id: ID, input: AppointmentInput) => transact((db) => updateAppointmentIn(db, id, input, new Date())),
    reschedule: (id: ID, input: RescheduleInput) => transact((db) => rescheduleIn(db, id, input, new Date())),
    changeStatus: (id: ID, to: AppointmentStatus, note = "") => transact((db) => changeStatusIn(db, id, to, note, new Date())),
  },

  payments: {
    list: (filter: { appointmentId?: ID; clientId?: ID } = {}): Promise<Payment[]> =>
      query((db) =>
        db.payments.filter(
          (p) => (!filter.appointmentId || p.appointmentId === filter.appointmentId) && (!filter.clientId || p.clientId === filter.clientId),
        ),
      ),
    register: (input: PaymentInput) => transact((db) => registerPaymentIn(db, input, new Date())),
  },

  /** Everything the availability engine needs, in one consistent snapshot. */
  availabilitySnapshot: () =>
    query((db) => ({
      services: db.services,
      professionals: db.professionals,
      resources: db.resources,
      appointments: db.appointments,
      timeBlocks: db.timeBlocks,
      settings: db.settings,
    })),
}

export type Api = typeof api
