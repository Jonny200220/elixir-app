/**
 * Pure write operations over the demo database. They validate everything again at
 * persistence time (availability, pricing, status transitions, idempotency) and are
 * reused by the async repositories and by unit tests.
 */
import type {
  AddressSnapshot,
  Appointment,
  AppointmentModality,
  AppointmentSource,
  AppointmentStatus,
  Client,
  DemoDatabase,
  ID,
  Payment,
  PaymentKind,
  PaymentMethod,
} from "@/types/domain"
import { appointmentToCandidate, checkAvailability, checkSelectedServiceResources, pickResource, serviceTiming, type Conflict } from "@/lib/domain/availability"
import { computePricing, PricingError } from "@/lib/domain/pricing"
import { derivePaymentStatus, planPayment, PaymentError } from "@/lib/domain/payments"
import { canTransition, isEditable, STATUS_LABEL } from "@/lib/domain/appointment-status"
import { emptyAesthetic, formatFolio } from "../seed"

export class DomainError extends Error {
  constructor(
    message: string,
    public readonly conflicts: Conflict[] = [],
  ) {
    super(message)
    this.name = "DomainError"
  }
}

const MINUTE = 60_000

export type ClientRef =
  | { mode: "existing"; clientId: ID }
  | { mode: "new"; firstName: string; lastName: string; phone: string; email?: string }

export interface AppointmentInput {
  client: ClientRef
  serviceId: ID
  variantId: ID | null
  /** Additional public-booking services share one contiguous appointment interval. */
  serviceItems?: { serviceId: ID; variantId: ID | null }[]
  professionalId: ID
  /** `"auto"` picks the first free eligible resource. */
  resourceId: ID | null | "auto"
  modality: AppointmentModality
  address: AddressSnapshot | null
  travelMin: number
  start: string
  durationMin: number
  prepMin?: number
  cleanupMin?: number
  status: AppointmentStatus
  source: AppointmentSource
  /** Overrides the catalog price (allowed in the demo). */
  basePriceCents?: number
  discountCents: number
  travelFeeCents: number
  depositCents: number
  notes: string
  reminders: Appointment["reminders"]
  bookingKey?: string | null
}

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "")
}

export function resolveClient(db: DemoDatabase, ref: ClientRef, now: Date): Client {
  if (ref.mode === "existing") {
    const client = db.clients.find((c) => c.id === ref.clientId)
    if (!client) throw new DomainError("El cliente seleccionado no existe.")
    return client
  }
  const firstName = ref.firstName.trim()
  const phone = ref.phone.trim()
  if (!firstName) throw new DomainError("El nombre del cliente es obligatorio.")
  if (normalizePhone(phone).length < 10) throw new DomainError("El teléfono debe tener al menos 10 dígitos.")
  const existing = db.clients.find((c) => normalizePhone(c.phone) === normalizePhone(phone))
  if (existing) return existing
  const client: Client = {
    id: `cli-${now.getTime().toString(36)}-${db.clients.length + 1}`,
    firstName,
    lastName: ref.lastName.trim(),
    phone,
    email: ref.email?.trim() || undefined,
    addresses: [],
    tags: ["Nueva"],
    notes: "",
    preferences: "",
    aesthetic: emptyAesthetic(),
    active: true,
    createdAt: now.toISOString(),
  }
  db.clients.push(client)
  return client
}

function validateAddress(modality: AppointmentModality, address: AddressSnapshot | null) {
  if (modality !== "home") return null
  if (!address) throw new DomainError("La dirección es obligatoria para servicios a domicilio.")
  const required: (keyof AddressSnapshot)[] = ["street", "exteriorNumber", "neighborhood", "municipality", "postalCode"]
  const missing = required.filter((k) => !String(address[k] ?? "").trim())
  if (missing.length) throw new DomainError("Completa calle, número, colonia, municipio y código postal.")
  if (!/^\d{5}$/.test(address.postalCode.trim())) throw new DomainError("El código postal debe tener 5 dígitos.")
  return address
}

function priceFor(db: DemoDatabase, input: AppointmentInput) {
  const service = db.services.find((s) => s.id === input.serviceId)
  if (!service) throw new DomainError("El tratamiento no existe.")
  const variant = service.variants.find((v) => v.id === input.variantId) ?? null
  const professional = db.professionals.find((p) => p.id === input.professionalId)
  const items = input.serviceItems?.map(({ serviceId, variantId }) => {
    const itemService = db.services.find((s) => s.id === serviceId)
    if (!itemService?.active || !itemService.modalities.includes(input.modality)) throw new DomainError("Uno de los tratamientos ya no está disponible.")
    if (!itemService.professionalIds.includes(input.professionalId) || !professional?.serviceIds.includes(serviceId)) throw new DomainError("La profesional no atiende uno de los tratamientos.")
    const itemVariant = itemService.variants.find((v) => v.id === variantId) ?? null
    if (variantId && !itemVariant) throw new DomainError("Una variante ya no está disponible.")
    return { serviceId, variantId, name: itemService.name, variantName: itemVariant?.name ?? null, priceCents: itemService.priceCents + (itemVariant?.priceDeltaCents ?? 0), timing: serviceTiming(itemService, variantId) }
  })
  if (items && (items.length < 2 || input.serviceItems?.[0].serviceId !== input.serviceId || input.serviceItems?.[0].variantId !== input.variantId)) {
    throw new DomainError("La selección de rituales no es válida.")
  }
  if (items) {
    const duration = items.reduce((sum, item) => sum + item.timing.durationMin + item.timing.prepMin + item.timing.cleanupMin, 0)
      - items[0].timing.prepMin - items.at(-1)!.timing.cleanupMin
    if (duration !== input.durationMin || items[0].timing.prepMin !== input.prepMin || items.at(-1)!.timing.cleanupMin !== input.cleanupMin) {
      throw new DomainError("La duración de los rituales cambió. Vuelve a elegir un horario.")
    }
  }
  try {
    const p = computePricing({
      basePriceCents: items ? items.reduce((sum, item) => sum + item.priceCents, 0) : (input.basePriceCents ?? service.priceCents),
      variantDeltaCents: items ? 0 : (variant?.priceDeltaCents ?? 0),
      discountCents: input.discountCents,
      travelFeeCents: input.modality === "home" ? input.travelFeeCents : 0,
      depositCents: input.depositCents,
    })
    return {
      service,
      variant,
      pricing: {
        serviceName: items ? items.map((item) => item.name).join(" + ") : service.name,
        variantName: items ? null : (variant?.name ?? null),
        services: items?.map((item) => ({
          serviceId: item.serviceId, variantId: item.variantId, name: item.name,
          variantName: item.variantName, priceCents: item.priceCents,
        })),
        basePriceCents: items ? items.reduce((sum, item) => sum + item.priceCents, 0) : (input.basePriceCents ?? service.priceCents),
        discountCents: p.discountCents,
        travelFeeCents: p.travelFeeCents,
        totalCents: p.totalCents,
        depositCents: p.depositCents,
      },
    }
  } catch (e) {
    if (e instanceof PricingError) throw new DomainError(e.message)
    throw e
  }
}

function assertAvailable(db: DemoDatabase, appointment: Appointment) {
  if (appointment.status === "cancelled") return
  const conflicts = checkAvailability(db, {
    appointmentId: appointment.id,
    professionalId: appointment.professionalId,
    resourceId: appointment.resourceId,
    serviceId: appointment.serviceId,
    modality: appointment.modality,
    start: new Date(appointment.start),
    durationMin: Math.round((new Date(appointment.end).getTime() - new Date(appointment.start).getTime()) / MINUTE),
    prepMin: appointment.prepMin,
    cleanupMin: appointment.cleanupMin,
    travelMin: appointment.travelMin,
  })
  if (conflicts.length) throw new DomainError(conflicts[0].message, conflicts)
}

function change(appointment: Appointment, description: string, now: Date) {
  appointment.changes.push({ id: `${appointment.id}-c${appointment.changes.length + 1}`, at: now.toISOString(), description })
}

export function createAppointmentIn(db: DemoDatabase, input: AppointmentInput, now: Date): Appointment {
  if (input.bookingKey) {
    const existing = db.appointments.find((a) => a.bookingKey === input.bookingKey)
    if (existing) return existing
  }
  const { service, pricing } = priceFor(db, input)
  const address = validateAddress(input.modality, input.address)
  const start = new Date(input.start)
  if (Number.isNaN(start.getTime())) throw new DomainError("La fecha u hora no es válida.")
  if (!Number.isInteger(input.durationMin) || input.durationMin < 5) throw new DomainError("La duración debe ser de al menos 5 minutos.")

  const travelMin = input.modality === "home" ? Math.max(0, input.travelMin) : 0
  let resourceId: ID | null
  if (input.resourceId === "auto") {
    const picked = pickResource(db, {
      professionalId: input.professionalId,
      serviceId: service.id,
      modality: input.modality,
      start,
      durationMin: input.durationMin,
      prepMin: input.prepMin ?? service.prepMin,
      cleanupMin: input.cleanupMin ?? service.cleanupMin,
      travelMin,
    })
    if (picked === undefined) throw new DomainError("No hay cabina o recurso disponible en ese horario.")
    resourceId = picked
  } else {
    resourceId = input.modality === "home" ? null : input.resourceId
  }

  // Validate the slot before creating a client, so a rejected booking leaves no trace.
  const id = `apt-${now.getTime().toString(36)}-${db.counters.folio + 1}`
  const draft: Appointment = {
    id,
    folio: formatFolio(db.counters.folio + 1),
    clientId: "",
    serviceId: service.id,
    variantId: input.variantId,
    professionalId: input.professionalId,
    resourceId,
    modality: input.modality,
    address,
    travelMin,
    start: start.toISOString(),
    end: new Date(start.getTime() + input.durationMin * MINUTE).toISOString(),
    prepMin: input.prepMin ?? service.prepMin,
    cleanupMin: input.cleanupMin ?? service.cleanupMin,
    status: input.status,
    paymentStatus: "pending",
    source: input.source,
    pricing,
    notes: input.notes.trim(),
    reminders: input.reminders,
    statusHistory: [{ id: `${id}-h1`, at: now.toISOString(), from: null, to: input.status, note: "Cita creada" }],
    changes: [],
    bookingKey: input.bookingKey ?? null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
  assertAvailable(db, draft)
  if (input.serviceItems) {
    const conflicts = checkSelectedServiceResources(db, input.serviceItems, appointmentToCandidate(draft))
    if (conflicts.length) throw new DomainError(conflicts[0].message, conflicts)
  }

  draft.clientId = resolveClient(db, input.client, now).id
  db.counters.folio += 1
  db.appointments.push(draft)
  return draft
}

export function updateAppointmentIn(db: DemoDatabase, id: ID, input: AppointmentInput, now: Date): Appointment {
  const current = db.appointments.find((a) => a.id === id)
  if (!current) throw new DomainError("La cita no existe.")
  if (current.pricing.services?.length && !input.serviceItems) {
    throw new DomainError("Esta reserva contiene varios rituales y no se puede convertir en una cita de un solo ritual desde el editor.")
  }
  if (!isEditable(current.status)) throw new DomainError("Las citas completadas, canceladas o no asistidas no se pueden editar.")
  const { service, pricing } = priceFor(db, input)
  const address = validateAddress(input.modality, input.address)
  const start = new Date(input.start)
  if (Number.isNaN(start.getTime())) throw new DomainError("La fecha u hora no es válida.")
  const paid = db.payments.filter((p) => p.appointmentId === id)
  const net = paid.reduce((s, p) => s + (p.kind === "refund" ? -p.amountCents : p.amountCents), 0)
  if (pricing.totalCents < net) throw new DomainError("El nuevo total es menor que lo ya pagado. Registra un reembolso primero.")

  const travelMin = input.modality === "home" ? Math.max(0, input.travelMin) : 0
  let resourceId = input.modality === "home" ? null : input.resourceId === "auto" ? current.resourceId : input.resourceId
  if (input.resourceId === "auto" && input.modality !== "home") {
    const picked = pickResource(db, {
      appointmentId: id,
      professionalId: input.professionalId,
      serviceId: service.id,
      modality: input.modality,
      start,
      durationMin: input.durationMin,
      prepMin: service.prepMin,
      cleanupMin: service.cleanupMin,
      travelMin,
    })
    if (picked === undefined) throw new DomainError("No hay cabina o recurso disponible en ese horario.")
    resourceId = picked
  }

  const next: Appointment = {
    ...current,
    clientId: resolveClient(db, input.client, now).id,
    serviceId: service.id,
    variantId: input.variantId,
    professionalId: input.professionalId,
    resourceId,
    modality: input.modality,
    address,
    travelMin,
    start: start.toISOString(),
    end: new Date(start.getTime() + input.durationMin * MINUTE).toISOString(),
    prepMin: service.prepMin,
    cleanupMin: service.cleanupMin,
    source: input.source,
    pricing,
    notes: input.notes.trim(),
    reminders: input.reminders,
    updatedAt: now.toISOString(),
  }
  assertAvailable(db, next)
  if (input.status !== current.status) applyStatus(next, input.status, "Cambio desde edición", now)
  next.paymentStatus = derivePaymentStatus(next.pricing.totalCents, next.pricing.depositCents, paid)
  change(next, "Cita editada", now)
  Object.assign(current, next)
  return current
}

export interface RescheduleInput {
  start: string
  durationMin: number
  professionalId?: ID
  resourceId?: ID | null
}

/** Move, resize or reassign. Revalidated at persistence time; invalid moves throw and nothing changes. */
export function rescheduleIn(db: DemoDatabase, id: ID, input: RescheduleInput, now: Date): Appointment {
  const current = db.appointments.find((a) => a.id === id)
  if (!current) throw new DomainError("La cita no existe.")
  if (!isEditable(current.status)) throw new DomainError("Esta cita ya no se puede mover.")
  const start = new Date(input.start)
  if (Number.isNaN(start.getTime()) || input.durationMin < 5) throw new DomainError("Horario o duración no válidos.")
  const next: Appointment = {
    ...current,
    start: start.toISOString(),
    end: new Date(start.getTime() + input.durationMin * MINUTE).toISOString(),
    professionalId: input.professionalId ?? current.professionalId,
    resourceId: current.modality === "home" ? null : input.resourceId !== undefined ? input.resourceId : current.resourceId,
    updatedAt: now.toISOString(),
  }
  assertAvailable(db, next)
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: db.settings.timeZone })
  const parts: string[] = []
  if (next.start !== current.start || next.end !== current.end) parts.push(`Horario: ${fmt(current.start)} → ${fmt(next.start)}`)
  if (next.professionalId !== current.professionalId) {
    const name = (pid: ID) => db.professionals.find((p) => p.id === pid)?.name ?? pid
    parts.push(`Profesional: ${name(current.professionalId)} → ${name(next.professionalId)}`)
  }
  if (next.resourceId !== current.resourceId) {
    const name = (rid: ID | null) => (rid ? (db.resources.find((r) => r.id === rid)?.name ?? rid) : "sin recurso")
    parts.push(`Recurso: ${name(current.resourceId)} → ${name(next.resourceId)}`)
  }
  change(next, parts.length ? `Reprogramada. ${parts.join(". ")}` : "Sin cambios", now)
  Object.assign(current, next)
  return current
}

function applyStatus(a: Appointment, to: AppointmentStatus, note: string, now: Date) {
  if (!canTransition(a.status, to)) {
    throw new DomainError(`No se puede pasar de "${STATUS_LABEL[a.status]}" a "${STATUS_LABEL[to]}".`)
  }
  a.statusHistory.push({ id: `${a.id}-h${a.statusHistory.length + 1}`, at: now.toISOString(), from: a.status, to, note })
  a.status = to
  a.updatedAt = now.toISOString()
}

export function changeStatusIn(db: DemoDatabase, id: ID, to: AppointmentStatus, note: string, now: Date): Appointment {
  const a = db.appointments.find((x) => x.id === id)
  if (!a) throw new DomainError("La cita no existe.")
  if (a.status === to) return a
  // Re-entering an active state (e.g. undoing a confirmation) must still respect availability.
  applyStatus(a, to, note, now)
  return a
}

export interface PaymentInput {
  appointmentId: ID
  amountCents: number
  method: PaymentMethod
  kind: PaymentKind
  note: string
  idempotencyKey: string
}

export function registerPaymentIn(db: DemoDatabase, input: PaymentInput, now: Date): Payment {
  const a = db.appointments.find((x) => x.id === input.appointmentId)
  if (!a) throw new DomainError("La cita no existe.")
  if (a.status === "cancelled" && input.kind === "payment") throw new DomainError("No se pueden registrar pagos en una cita cancelada.")
  const existing = db.payments.filter((p) => p.appointmentId === a.id)
  try {
    const plan = planPayment({ totalCents: a.pricing.totalCents, payments: existing, amountCents: input.amountCents, kind: input.kind, idempotencyKey: input.idempotencyKey })
    if (plan.duplicate) return plan.payment
  } catch (e) {
    if (e instanceof PaymentError) throw new DomainError(e.message)
    throw e
  }
  const payment: Payment = {
    id: `pay-${now.getTime().toString(36)}-${db.payments.length + 1}`,
    appointmentId: a.id,
    clientId: a.clientId,
    amountCents: input.amountCents,
    method: input.method,
    kind: input.kind,
    note: input.note.trim(),
    idempotencyKey: input.idempotencyKey,
    createdAt: now.toISOString(),
  }
  db.payments.push(payment)
  a.paymentStatus = derivePaymentStatus(a.pricing.totalCents, a.pricing.depositCents, [...existing, payment])
  change(a, `${input.kind === "refund" ? "Reembolso" : "Pago"} registrado`, now)
  a.updatedAt = now.toISOString()
  return payment
}
