/**
 * Rules for bookings made from the public portal. The server rebuilds the whole
 * appointment from the catalog: the visitor only chooses ids, a time and contact
 * data, so prices, deposits, status and source can never be tampered with.
 */
import { serviceTiming } from "@/lib/domain/availability"
import { DomainError, type AppointmentInput } from "@/mocks/repositories/appointment-ops"
import type { AppointmentModality, BusinessSettings, ID, Service } from "@/types/domain"
import { addressSchema, contactSchema } from "./booking-schemas"
import { availableModalities, bookingPricing, isBookableService, toAddressSnapshot, type AddressDraft, type ContactDraft } from "./booking-state"

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export interface PublicBookingRequest {
  serviceId: ID
  variantId: ID | null
  modality: AppointmentModality
  professionalId: ID
  /** ISO start chosen from the slots returned by the server. */
  start: string
  address: AddressDraft | null
  contact: ContactDraft
  /** Idempotency key generated in the visitor's browser. */
  bookingKey: string
}

export interface PublicCatalog {
  settings: BusinessSettings
  services: Service[]
}

export function assertBookingWindow(settings: BusinessSettings, start: Date, now: Date) {
  if (Number.isNaN(start.getTime())) throw new DomainError("El horario elegido no es válido.")
  if (start.getTime() < now.getTime() + settings.bookingLeadMinutes * MINUTE) {
    throw new DomainError(`Las reservas en línea requieren al menos ${settings.bookingLeadMinutes} minutos de anticipación.`)
  }
  if (start.getTime() > now.getTime() + (settings.bookingHorizonDays + 1) * DAY) {
    throw new DomainError(`Solo puedes reservar hasta ${settings.bookingHorizonDays} días a partir de hoy.`)
  }
}

export function buildPublicBookingInput(catalog: PublicCatalog, r: PublicBookingRequest, now: Date): AppointmentInput {
  const { settings } = catalog
  if (!r.bookingKey || r.bookingKey.length > 100) throw new DomainError("No pudimos identificar tu reserva. Recarga la página e inténtalo de nuevo.")

  const service = catalog.services.find((s) => s.id === r.serviceId)
  if (!service || !isBookableService(service)) throw new DomainError("Este ritual no está disponible para reservar en línea.")
  if (r.variantId !== null && !service.variants.some((v) => v.id === r.variantId)) throw new DomainError("La variante elegida no existe.")
  if (service.variants.length > 0 && r.variantId === null) throw new DomainError("Elige una variante del ritual.")
  if (!availableModalities(service, settings).includes(r.modality)) throw new DomainError("Este ritual no se ofrece en la modalidad elegida.")

  const contact = contactSchema.safeParse(r.contact)
  if (!contact.success) throw new DomainError(contact.error.issues[0]?.message ?? "Revisa tus datos de contacto.")
  let address = null
  if (r.modality === "home") {
    const parsed = addressSchema.safeParse(r.address)
    if (!parsed.success || !r.address) throw new DomainError(parsed.error?.issues[0]?.message ?? "La dirección es obligatoria.")
    address = toAddressSnapshot(r.address)
  }

  const start = new Date(r.start)
  assertBookingWindow(settings, start, now)

  const pricing = bookingPricing(service, r.variantId, r.modality, settings)
  const comments = r.contact.comments.trim()
  const email = r.contact.email.trim()
  return {
    client: {
      mode: "new",
      firstName: r.contact.firstName.trim(),
      lastName: r.contact.lastName.trim(),
      phone: r.contact.phone.trim(),
      email: email || undefined,
    },
    serviceId: service.id,
    variantId: r.variantId,
    professionalId: r.professionalId,
    resourceId: "auto",
    modality: r.modality,
    address,
    travelMin: r.modality === "home" ? settings.defaultTravelMinutes : 0,
    start: start.toISOString(),
    durationMin: serviceTiming(service, r.variantId).durationMin,
    status: "pending",
    source: "web",
    discountCents: 0,
    travelFeeCents: pricing.travelFeeCents,
    depositCents: pricing.depositCents,
    notes: comments ? `Comentarios del portal: ${comments}` : "",
    reminders: { whatsapp: true, email: Boolean(email), hoursBefore: 24 },
    bookingKey: r.bookingKey,
  }
}
