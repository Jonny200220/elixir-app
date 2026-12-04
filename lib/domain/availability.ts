/**
 * Centralized availability rules shared by the studio agenda and the public portal.
 *
 * Every interval is half-open: [start, end). Two intervals overlap only when
 * a.start < b.end && b.start < a.end, so back-to-back appointments are allowed.
 *
 * Professional time = [start - prep - travel, end + cleanup + travel)
 * Resource time     = [start - prep, end + cleanup)   (in-studio only; home visits use no cabin)
 */
import { TZDate } from "@date-fns/tz"
import type {
  Appointment,
  AppointmentModality,
  ID,
  Professional,
  Resource,
  Service,
  TimeBlock,
  TimeOfDay,
  Weekday,
} from "@/types/domain"

export interface AvailabilityData {
  services: Service[]
  professionals: Professional[]
  resources: Resource[]
  appointments: Appointment[]
  timeBlocks: TimeBlock[]
  /**
   * IANA business time zone used for weekdays, working hours and messages.
   * Omitted = the process time zone (browser-only callers).
   */
  timeZone?: string
}

export interface SlotCandidate {
  /** The appointment being edited, excluded from its own check. */
  appointmentId?: ID | null
  professionalId: ID
  resourceId: ID | null
  serviceId: ID
  modality: AppointmentModality
  start: Date
  durationMin: number
  prepMin: number
  cleanupMin: number
  /** One-way travel minutes for home visits; applied before and after. */
  travelMin: number
}

export type ConflictCode =
  | "invalid_duration"
  | "service_inactive"
  | "modality_not_offered"
  | "professional_inactive"
  | "professional_not_authorized"
  | "outside_hours"
  | "professional_break"
  | "time_block"
  | "professional_busy"
  | "resource_required"
  | "resource_not_eligible"
  | "resource_unavailable"
  | "resource_busy"
  | "home_without_resource"

export interface Conflict {
  code: ConflictCode
  message: string
  appointmentId?: ID
  blockId?: ID
}

export interface Interval {
  start: number
  end: number
}

const MINUTE = 60_000

export const overlaps = (a: Interval, b: Interval): boolean => a.start < b.end && b.start < a.end

/** A date whose calendar getters/setters operate in `timeZone` (or the process zone). */
export function zoned(date: Date | number, timeZone?: string): Date {
  const ms = typeof date === "number" ? date : date.getTime()
  return timeZone ? new TZDate(ms, timeZone) : new Date(ms)
}

export function timeOnDate(day: Date, time: TimeOfDay, timeZone?: string): Date {
  const [h, m] = time.split(":").map(Number)
  const d = zoned(day, timeZone)
  d.setHours(h, m, 0, 0)
  return new Date(d.getTime())
}

export function candidateEnd(c: SlotCandidate): Date {
  return new Date(c.start.getTime() + c.durationMin * MINUTE)
}

export function professionalInterval(c: SlotCandidate): Interval {
  const travel = c.modality === "home" ? c.travelMin : 0
  const start = c.start.getTime()
  return {
    start: start - (c.prepMin + travel) * MINUTE,
    end: start + (c.durationMin + c.cleanupMin + travel) * MINUTE,
  }
}

export function resourceInterval(c: SlotCandidate): Interval | null {
  if (c.modality === "home" || !c.resourceId) return null
  const start = c.start.getTime()
  return { start: start - c.prepMin * MINUTE, end: start + (c.durationMin + c.cleanupMin) * MINUTE }
}

export function appointmentToCandidate(a: Appointment): SlotCandidate {
  const start = new Date(a.start)
  return {
    appointmentId: a.id,
    professionalId: a.professionalId,
    resourceId: a.resourceId,
    serviceId: a.serviceId,
    modality: a.modality,
    start,
    durationMin: Math.round((new Date(a.end).getTime() - start.getTime()) / MINUTE),
    prepMin: a.prepMin,
    cleanupMin: a.cleanupMin,
    travelMin: a.travelMin,
  }
}

/** Appointments that occupy time. Cancelled ones never block availability. */
export const isBlocking = (a: Appointment): boolean => a.status !== "cancelled"

const timeFormatter = (timeZone?: string) => (ms: number) =>
  new Date(ms).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone })

export function checkAvailability(data: AvailabilityData, c: SlotCandidate): Conflict[] {
  const conflicts: Conflict[] = []
  const tz = data.timeZone
  const fmt = timeFormatter(tz)
  const service = data.services.find((s) => s.id === c.serviceId)
  const pro = data.professionals.find((p) => p.id === c.professionalId)

  if (!Number.isFinite(c.durationMin) || c.durationMin <= 0 || Number.isNaN(c.start.getTime())) {
    return [{ code: "invalid_duration", message: "La fecha u hora y la duración deben ser válidas." }]
  }
  if (!service || !service.active) {
    conflicts.push({ code: "service_inactive", message: "El tratamiento no está activo." })
  }
  if (service && !service.modalities.includes(c.modality)) {
    conflicts.push({ code: "modality_not_offered", message: "El tratamiento no se ofrece en esta modalidad." })
  }
  if (!pro || !pro.active) {
    conflicts.push({ code: "professional_inactive", message: "La profesional no está activa." })
    return conflicts
  }
  if (!pro.serviceIds.includes(c.serviceId) || (service && !service.professionalIds.includes(pro.id))) {
    conflicts.push({ code: "professional_not_authorized", message: `${pro.name} no está autorizada para este tratamiento.` })
  }
  if (!pro.modalities.includes(c.modality)) {
    conflicts.push({ code: "modality_not_offered", message: `${pro.name} no atiende en esta modalidad.` })
  }

  const proTime = professionalInterval(c)

  // Working hours and scheduled breaks (buffers and travel included).
  const day = pro.schedule[zoned(c.start, tz).getDay() as Weekday]
  if (!day?.enabled) {
    conflicts.push({ code: "outside_hours", message: `${pro.name} no trabaja este día.` })
  } else {
    const open = timeOnDate(c.start, day.start, tz).getTime()
    const close = timeOnDate(c.start, day.end, tz).getTime()
    if (proTime.start < open || proTime.end > close) {
      conflicts.push({
        code: "outside_hours",
        message: `Fuera del horario laboral (${day.start}–${day.end}), incluyendo preparación, limpieza o traslado.`,
      })
    }
    for (const br of day.breaks) {
      const brInterval = { start: timeOnDate(c.start, br.start, tz).getTime(), end: timeOnDate(c.start, br.end, tz).getTime() }
      if (overlaps(proTime, brInterval)) {
        conflicts.push({ code: "professional_break", message: `Se cruza con el descanso "${br.label}" (${br.start}–${br.end}).` })
      }
    }
  }

  // Time blocks for the professional or for the whole team.
  for (const b of data.timeBlocks) {
    if (b.resourceId) continue
    if (b.professionalId && b.professionalId !== pro.id) continue
    const bi = { start: new Date(b.start).getTime(), end: new Date(b.end).getTime() }
    if (overlaps(proTime, bi)) {
      conflicts.push({
        code: "time_block",
        blockId: b.id,
        message: `Horario bloqueado: ${b.reason || "sin motivo"} (${fmt(bi.start)}–${fmt(bi.end)}).`,
      })
    }
  }

  const others = data.appointments.filter((a) => isBlocking(a) && a.id !== c.appointmentId)

  for (const a of others) {
    if (a.professionalId !== pro.id) continue
    if (overlaps(proTime, professionalInterval(appointmentToCandidate(a)))) {
      conflicts.push({
        code: "professional_busy",
        appointmentId: a.id,
        message: `${pro.name} ya tiene la cita ${a.folio} (${fmt(new Date(a.start).getTime())}–${fmt(new Date(a.end).getTime())}), considerando preparación, limpieza y traslado.`,
      })
    }
  }

  // Resources.
  if (c.modality === "home") {
    if (c.resourceId) {
      conflicts.push({ code: "home_without_resource", message: "Las citas a domicilio no usan cabina." })
    }
    return conflicts
  }

  const needsResource = (service?.resourceIds.length ?? 0) > 0
  if (!c.resourceId) {
    if (needsResource) conflicts.push({ code: "resource_required", message: "Selecciona una cabina o recurso." })
    return conflicts
  }

  const resource = data.resources.find((r) => r.id === c.resourceId)
  if (service && needsResource && !service.resourceIds.includes(c.resourceId)) {
    conflicts.push({ code: "resource_not_eligible", message: `${resource?.name ?? "El recurso"} no es compatible con este tratamiento.` })
  }
  if (!resource || !resource.active) {
    conflicts.push({ code: "resource_unavailable", message: "El recurso no está activo." })
    return conflicts
  }

  const resTime = resourceInterval(c)!
  for (const b of data.timeBlocks) {
    if (b.resourceId !== resource.id) continue
    const bi = { start: new Date(b.start).getTime(), end: new Date(b.end).getTime() }
    if (overlaps(resTime, bi)) {
      conflicts.push({
        code: "resource_unavailable",
        blockId: b.id,
        message: `${resource.name} no está disponible: ${b.reason || "mantenimiento"} (${fmt(bi.start)}–${fmt(bi.end)}).`,
      })
    }
  }

  if (resource.exclusive) {
    for (const a of others) {
      if (a.resourceId !== resource.id || a.modality === "home") continue
      const other = resourceInterval(appointmentToCandidate(a))
      if (other && overlaps(resTime, other)) {
        conflicts.push({
          code: "resource_busy",
          appointmentId: a.id,
          message: `${resource.name} está ocupada por la cita ${a.folio} (${fmt(new Date(a.start).getTime())}–${fmt(new Date(a.end).getTime())}).`,
        })
      }
    }
  }

  return conflicts
}

/** First eligible resource that is free for the candidate, `null` if none is needed, `undefined` if none is free. */
export function pickResource(data: AvailabilityData, c: Omit<SlotCandidate, "resourceId">): ID | null | undefined {
  const service = data.services.find((s) => s.id === c.serviceId)
  if (c.modality === "home" || !service || service.resourceIds.length === 0) return null
  for (const resourceId of service.resourceIds) {
    const conflicts = checkAvailability(data, { ...c, resourceId })
    if (!conflicts.some((x) => x.code.startsWith("resource"))) return resourceId
  }
  return undefined
}

export interface ServiceTiming {
  durationMin: number
  prepMin: number
  cleanupMin: number
}

export function serviceTiming(service: Service, variantId: ID | null): ServiceTiming {
  const variant = service.variants.find((v) => v.id === variantId)
  return {
    durationMin: service.durationMin + (variant?.durationDeltaMin ?? 0),
    prepMin: service.prepMin,
    cleanupMin: service.cleanupMin,
  }
}

/** Check each selected service's cabin at its actual point in the combined booking. */
export function checkSelectedServiceResources(
  data: AvailabilityData,
  selections: { serviceId: ID; variantId: ID | null }[],
  combined: SlotCandidate,
): Conflict[] {
  if (combined.modality === "home" || selections.length < 2) return []
  const services = selections.map((selection) => data.services.find((service) => service.id === selection.serviceId))
  if (services.some((service) => !service)) return [{ code: "service_inactive", message: "Uno de los tratamientos ya no está disponible." }]
  const requiredResources = new Set(services.flatMap((service) => service!.resourceIds))
  if (requiredResources.size > 1 && data.professionals.filter((pro) => pro.active).length > 1) {
    return [{ code: "resource_unavailable", message: "Esta combinación requiere recursos distintos y solo se admite cuando atiende una profesional." }]
  }
  const timings = selections.map((selection, index) => serviceTiming(services[index]!, selection.variantId))
  let offsetMin = 0
  for (let index = 0; index < selections.length; index++) {
    const segment: Omit<SlotCandidate, "resourceId"> = {
      appointmentId: combined.appointmentId,
      professionalId: combined.professionalId,
      serviceId: selections[index].serviceId,
      modality: combined.modality,
      start: new Date(combined.start.getTime() + offsetMin * MINUTE),
      travelMin: 0,
      ...timings[index],
    }
    const resourceId = pickResource(data, segment)
    if (resourceId === undefined) return [{ code: "resource_unavailable", message: "No hay cabina disponible para uno de los rituales." }]
    const conflicts = checkAvailability(data, { ...segment, resourceId }).filter((conflict) => conflict.code.startsWith("resource"))
    if (conflicts.length) return conflicts
    offsetMin += timings[index].durationMin + timings[index].cleanupMin + (timings[index + 1]?.prepMin ?? 0)
  }
  return []
}

export interface SlotQuery {
  serviceId: ID
  variantId: ID | null
  additionalServices?: { serviceId: ID; variantId: ID | null }[]
  modality: AppointmentModality
  professionalId: ID | "any"
  date: Date
  stepMin: number
  travelMin: number
  now?: Date
  /** Minimum minutes between now and the slot start. */
  leadMin?: number
}

export interface AvailableSlot {
  start: Date
  end: Date
  professionalId: ID
  resourceId: ID | null
}

/** Valid start times for a day, using exactly the same rules as `checkAvailability`. */
export function findAvailableSlots(data: AvailabilityData, q: SlotQuery): AvailableSlot[] {
  const service = data.services.find((s) => s.id === q.serviceId)
  if (!service || !service.active) return []
  const selections = [{ serviceId: q.serviceId, variantId: q.variantId }, ...(q.additionalServices ?? [])]
  if (new Set(selections.map((s) => s.serviceId)).size !== selections.length) return []
  const selected = selections.map((s) => data.services.find((service) => service.id === s.serviceId))
  if (selected.some((s) => !s?.active || !s.modalities.includes(q.modality))) return []
  const timings = selections.map((s, i) => serviceTiming(selected[i]!, s.variantId))
  const timing = {
    durationMin: timings.reduce((sum, t) => sum + t.durationMin + t.prepMin + t.cleanupMin, 0) - timings[0].prepMin - timings.at(-1)!.cleanupMin,
    prepMin: timings[0].prepMin,
    cleanupMin: timings.at(-1)!.cleanupMin,
  }
  const pros = data.professionals.filter(
    (p) =>
      p.active &&
      selected.every((s) => s && p.serviceIds.includes(s.id) && s.professionalIds.includes(p.id) && p.modalities.includes(q.modality)) &&
      (q.professionalId === "any" || p.id === q.professionalId),
  )
  const earliest = (q.now ?? new Date()).getTime() + (q.leadMin ?? 0) * MINUTE
  const dayStart = timeOnDate(q.date, "00:00", data.timeZone)

  const slots: AvailableSlot[] = []
  for (let minute = 0; minute < 24 * 60; minute += q.stepMin) {
    const start = new Date(dayStart.getTime() + minute * MINUTE)
    if (start.getTime() < earliest) continue
    for (const pro of pros) {
      const base = {
        appointmentId: null,
        professionalId: pro.id,
        serviceId: service.id,
        modality: q.modality,
        start,
        travelMin: q.modality === "home" ? q.travelMin : 0,
        ...timing,
      }
      const resourceId = pickResource(data, base)
      if (resourceId === undefined) continue
      if (checkAvailability(data, { ...base, resourceId }).length === 0
        && checkSelectedServiceResources(data, selections, { ...base, resourceId }).length === 0) {
        slots.push({ start, end: candidateEnd({ ...base, resourceId }), professionalId: pro.id, resourceId })
        break
      }
    }
  }
  return slots
}
