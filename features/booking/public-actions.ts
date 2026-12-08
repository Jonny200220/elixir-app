"use server"

/**
 * Public booking portal (no sign-in). Visitors never get direct database access:
 * these actions read with the server-only client and return only what the portal
 * needs (no other clients, no other appointments, no commissions or notes).
 */
import { TZDate } from "@date-fns/tz"
import { findAvailableSlots } from "@/lib/domain/availability"
import { getAdminClient } from "@/lib/supabase/admin"
import * as m from "@/lib/data/mappers"
import type { ActionResult } from "@/lib/data/result"
import { createAppointmentWithOutcome } from "@/lib/data/server/appointments"
import { runAction } from "@/lib/data/server/run"
import { check, loadWorkingSet } from "@/lib/data/server/working-set"
import { DomainError } from "@/mocks/repositories/appointment-ops"
import type {
  AddressSnapshot,
  AppointmentModality,
  AppointmentPricing,
  AppointmentStatus,
  BusinessSettings,
  ID,
  Professional,
  Service,
  ServiceCategory,
} from "@/types/domain"
import { availableModalities, isBookableService } from "./booking-state"
import type { ServiceSelection } from "./booking-state"
import { buildPublicBookingInput, type PublicBookingRequest } from "./public-booking"
import { assertPendingBookingLimit } from "./pending-limit"
import { bookingEmailFromAppointment, sendBookingConfirmationEmail } from "./booking-email"
import { bookingWhatsappFromAppointment, sendSandboxBookingWhatsapp } from "./booking-whatsapp"

export type PublicProfessional = Pick<Professional, "id" | "name" | "initials" | "color" | "specialties" | "serviceIds" | "modalities" | "active">

export interface PublicCatalogView {
  settings: BusinessSettings
  categories: ServiceCategory[]
  services: Service[]
  professionals: PublicProfessional[]
}

export interface PublicSlot {
  start: string
  end: string
  professionalId: ID
}

export interface PublicSlotQuery {
  serviceId: ID
  variantId: ID | null
  additionalServices?: ServiceSelection[]
  modality: AppointmentModality
  professionalId: ID | "any"
  /** Calendar day in the business time zone, `yyyy-MM-dd`. */
  date: string
}

export interface PublicBookingView {
  folio: string
  status: AppointmentStatus
  start: string
  end: string
  modality: AppointmentModality
  address: AddressSnapshot | null
  professionalName: string
  pricing: AppointmentPricing
  depositPercent: number
}

async function loadCatalog(): Promise<PublicCatalogView> {
  const admin = getAdminClient()
  const [settings, categories, services, professionals] = await Promise.all([
    admin.from("settings").select("data").eq("id", 1).single().then(check),
    admin.from("service_categories").select("*").order("name").then(check),
    admin.from("services").select("*").eq("active", true).eq("public_visible", true).order("name").then(check),
    admin.from("professionals").select("*").eq("active", true).order("name").then(check),
  ])
  return {
    settings: m.toSettings(settings),
    categories: categories.map(m.toCategory),
    services: services.map(m.toService),
    professionals: professionals.map(m.toProfessional).map(({ id, name, initials, color, specialties, serviceIds, modalities, active }) => ({
      id,
      name,
      initials,
      color,
      specialties,
      serviceIds,
      modalities,
      active,
    })),
  }
}

export async function getPublicCatalogAction(): Promise<ActionResult<PublicCatalogView>> {
  return runAction(loadCatalog)
}

export async function getPublicSlotsAction(q: PublicSlotQuery): Promise<ActionResult<PublicSlot[]>> {
  return runAction(async () => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.date)
    if (!match) throw new DomainError("La fecha no es válida.")
    const catalog = await loadCatalog()
    const samantha = catalog.professionals.find((p) => p.active && p.name.trim().toLowerCase() === "samantha")
    if (!samantha) return []
    const selections = [{ serviceId: q.serviceId, variantId: q.variantId }, ...(q.additionalServices ?? [])]
    if (selections.length > catalog.services.length || new Set(selections.map((s) => s.serviceId)).size !== selections.length) return []
    if (selections.some(({ serviceId, variantId }) => {
      const service = catalog.services.find((s) => s.id === serviceId)
      return !service || !isBookableService(service) || !availableModalities(service, catalog.settings).includes(q.modality)
        || (service.variants.length > 0 && !service.variants.some((v) => v.id === variantId))
    })) return []

    const { settings } = catalog
    const dayStart = new TZDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]), settings.timeZone)
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)
    const now = new Date()
    const horizonEnd = now.getTime() + (settings.bookingHorizonDays + 1) * 24 * 60 * 60 * 1000
    if (dayEnd.getTime() <= now.getTime() || dayStart.getTime() > horizonEnd) return []

    const ws = await loadWorkingSet(getAdminClient(), { windows: [{ start: dayStart.toISOString(), end: dayEnd.toISOString() }] })
    const slots = findAvailableSlots(ws, {
      serviceId: q.serviceId,
      variantId: q.variantId,
      additionalServices: q.additionalServices,
      modality: q.modality,
      professionalId: samantha.id,
      date: dayStart,
      stepMin: settings.slotMinutes || 30,
      travelMin: q.modality === "home" ? settings.defaultTravelMinutes : 0,
      now,
      leadMin: settings.bookingLeadMinutes,
    })
    return slots
      .filter((s) => s.start.getTime() <= horizonEnd)
      .map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString(), professionalId: s.professionalId }))
  })
}

export async function createPublicBookingAction(request: PublicBookingRequest): Promise<ActionResult<{ folio: string; bookingKey: string }>> {
  return runAction(async () => {
    const catalog = await loadCatalog()
    const now = new Date()
    const input = buildPublicBookingInput(catalog, request, now)
    if (input.client.mode === "new") await assertPendingBookingLimit(getAdminClient(), input.client.phone, request.bookingKey, now)
    const { appointment, created } = await createAppointmentWithOutcome(input)
    if (created) {
      const email = bookingEmailFromAppointment(appointment, catalog.settings.timeZone)
      if (email) {
        try {
          await sendBookingConfirmationEmail(email)
        } catch (error) {
          console.error("Booking email delivery failed", error)
        }
      }
      const whatsapp = bookingWhatsappFromAppointment(appointment, catalog.settings.timeZone)
      if (whatsapp) {
        try {
          await sendSandboxBookingWhatsapp(whatsapp)
        } catch (error) {
          console.error("Sandbox WhatsApp delivery failed", error)
        }
      }
    }
    return { folio: appointment.folio, bookingKey: request.bookingKey }
  })
}

/** Confirmation lookup: requires both the folio and the visitor's private booking key. */
export async function getPublicBookingAction(folio: string, bookingKey: string): Promise<ActionResult<PublicBookingView | null>> {
  return runAction(async () => {
    if (!folio || !bookingKey) return null
    const admin = getAdminClient()
    const row = check(await admin.from("appointments").select("*").eq("folio", folio).eq("booking_key", bookingKey).maybeSingle())
    if (!row) return null
    const appointment = m.toAppointment(row)
    const [pro, settings] = await Promise.all([
      admin.from("professionals").select("name").eq("id", appointment.professionalId).maybeSingle().then(check),
      admin.from("settings").select("data").eq("id", 1).single().then(check),
    ])
    return {
      folio: appointment.folio,
      status: appointment.status,
      start: appointment.start,
      end: appointment.end,
      modality: appointment.modality,
      address: appointment.address,
      professionalName: pro?.name ?? "Por asignar",
      pricing: appointment.pricing,
      depositPercent: m.toSettings(settings).depositPercent,
    }
  })
}
