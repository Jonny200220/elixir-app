/**
 * Client-side state of the public booking wizard. It only stores the visitor's
 * selections (ids, ISO strings and form text); entities stay in the demo database.
 */
import type {
  AddressSnapshot,
  AppointmentModality,
  BusinessSettings,
  ID,
  Professional,
  Service,
} from "@/types/domain"
import { computePricing, suggestedDeposit, type PricingResult } from "@/lib/domain/pricing"
import { serviceTiming } from "@/lib/domain/availability"

export interface ServiceSelection {
  serviceId: ID
  variantId: ID | null
}

export type StepId = "service" | "modality" | "professional" | "datetime" | "contact" | "summary"

export const STEP_LABEL: Record<StepId, string> = {
  service: "Ritual",
  modality: "Modalidad",
  professional: "Profesional",
  datetime: "Fecha y hora",
  contact: "Tus datos",
  summary: "Resumen",
}

export interface AddressDraft {
  street: string
  exteriorNumber: string
  interiorNumber: string
  neighborhood: string
  municipality: string
  postalCode: string
  references: string
  mapUrl: string
}

export interface ContactDraft {
  firstName: string
  lastName: string
  phone: string
  email: string
  comments: string
}

export interface SelectedSlot {
  /** ISO start time. */
  start: string
  /** Professional the availability engine assigned to this slot. */
  professionalId: ID
}

export interface BookingDraft {
  serviceId: ID | null
  variantId: ID | null
  additionalServices: ServiceSelection[]
  modality: AppointmentModality | null
  address: AddressDraft
  /** A specific professional or `"any"`. */
  professionalId: ID | "any"
  /** `yyyy-MM-dd` of the day shown in the time step. */
  date: string | null
  slot: SelectedSlot | null
  contact: ContactDraft
}

export const emptyAddress: AddressDraft = {
  street: "",
  exteriorNumber: "",
  interiorNumber: "",
  neighborhood: "",
  municipality: "",
  postalCode: "",
  references: "",
  mapUrl: "",
}

export const initialDraft: BookingDraft = {
  serviceId: null,
  variantId: null,
  additionalServices: [],
  modality: null,
  address: emptyAddress,
  professionalId: "any",
  date: null,
  slot: null,
  contact: { firstName: "", lastName: "", phone: "", email: "", comments: "" },
}

export type DraftAction =
  | { type: "service"; serviceId: ID }
  | { type: "variant"; serviceId: ID; variantId: ID }
  | { type: "modality"; modality: AppointmentModality }
  | { type: "address"; patch: Partial<AddressDraft> }
  | { type: "professional"; professionalId: ID | "any" }
  | { type: "date"; date: string }
  | { type: "slot"; slot: SelectedSlot | null }
  | { type: "contact"; patch: Partial<ContactDraft> }

/** Changing an earlier choice invalidates the time already picked. */
export function draftReducer(state: BookingDraft, action: DraftAction): BookingDraft {
  switch (action.type) {
    case "service":
      if (state.serviceId === action.serviceId) {
        const [first, ...rest] = state.additionalServices
        return { ...state, serviceId: first?.serviceId ?? null, variantId: first?.variantId ?? null, additionalServices: rest, modality: null, slot: null }
      }
      if (state.additionalServices.some((s) => s.serviceId === action.serviceId)) {
        return { ...state, additionalServices: state.additionalServices.filter((s) => s.serviceId !== action.serviceId), modality: null, slot: null }
      }
      if (state.serviceId) {
        return { ...state, additionalServices: [...state.additionalServices, { serviceId: action.serviceId, variantId: null }], modality: null, slot: null }
      }
      return { ...state, serviceId: action.serviceId, variantId: null, modality: null, slot: null }
    case "variant":
      return action.serviceId === state.serviceId
        ? { ...state, variantId: action.variantId, slot: null }
        : { ...state, additionalServices: state.additionalServices.map((s) => s.serviceId === action.serviceId ? { ...s, variantId: action.variantId } : s), slot: null }
    case "modality":
      if (state.modality === action.modality) return state
      return { ...state, modality: action.modality, professionalId: "any", slot: null }
    case "address":
      return { ...state, address: { ...state.address, ...action.patch } }
    case "professional":
      return { ...state, professionalId: action.professionalId, slot: null }
    case "date":
      return { ...state, date: action.date, slot: null }
    case "slot":
      return { ...state, slot: action.slot }
    case "contact":
      return { ...state, contact: { ...state.contact, ...action.patch } }
  }
}

/** Services offered online: active and published. */
export const isBookableService = (s: Service) => s.active && s.publicVisible

/** Modalities enabled by the business AND supported by the service. */
export function availableModalities(service: Service, settings: BusinessSettings): AppointmentModality[] {
  return (["studio", "home"] as const).filter((m) => settings.modalities[m] && service.modalities.includes(m))
}

/** Professionals who can perform the service in the chosen modality. */
/** Fields the portal needs; public payloads never include schedules or commissions. */
export type BookableProfessional = Pick<Professional, "id" | "name" | "initials" | "color" | "specialties" | "serviceIds" | "modalities" | "active">

export function eligibleProfessionals<P extends BookableProfessional>(professionals: P[], service: Service, modality: AppointmentModality): P[] {
  return professionals.filter(
    (p) =>
      p.active &&
      p.serviceIds.includes(service.id) &&
      service.professionalIds.includes(p.id) &&
      p.modalities.includes(modality),
  )
}

export function selectedServices(draft: Pick<BookingDraft, "serviceId" | "variantId" | "additionalServices">): ServiceSelection[] {
  return draft.serviceId ? [{ serviceId: draft.serviceId, variantId: draft.variantId }, ...draft.additionalServices] : []
}

export function combinedServiceTiming(services: Service[], selections: ServiceSelection[]) {
  const timings = selections.map((selection) => {
    const service = services.find((s) => s.id === selection.serviceId)
    if (!service) throw new Error(`Unknown service: ${selection.serviceId}`)
    return serviceTiming(service, selection.variantId)
  })
  return {
    durationMin: timings.reduce((total, timing) => total + timing.durationMin + timing.prepMin + timing.cleanupMin, 0)
      - (timings[0]?.prepMin ?? 0) - (timings.at(-1)?.cleanupMin ?? 0),
    prepMin: timings[0]?.prepMin ?? 0,
    cleanupMin: timings.at(-1)?.cleanupMin ?? 0,
  }
}

export function bookingPricingForServices(
  services: Service[], selections: ServiceSelection[], modality: AppointmentModality, settings: BusinessSettings,
): PricingResult {
  const basePriceCents = selections.reduce((total, selection) => total + (services.find((s) => s.id === selection.serviceId)?.priceCents ?? 0), 0)
  const variantDeltaCents = selections.reduce((total, selection) => {
    const service = services.find((s) => s.id === selection.serviceId)
    return total + (service?.variants.find((v) => v.id === selection.variantId)?.priceDeltaCents ?? 0)
  }, 0)
  const travelFeeCents = modality === "home" ? settings.defaultTravelFeeCents : 0
  const totalCents = basePriceCents + variantDeltaCents + travelFeeCents
  return computePricing({ basePriceCents, variantDeltaCents, travelFeeCents, depositCents: suggestedDeposit(totalCents, settings.depositPercent) })
}

/** Professional selection is temporarily hidden while Samantha handles public bookings. */
export function visibleSteps(): StepId[] {
  return ["service", "modality", "datetime", "contact", "summary"]
}

export function bookingPricing(
  service: Service,
  variantId: ID | null,
  modality: AppointmentModality,
  settings: BusinessSettings,
): PricingResult {
  const variant = service.variants.find((v) => v.id === variantId)
  const travelFeeCents = modality === "home" ? settings.defaultTravelFeeCents : 0
  const totalCents = service.priceCents + (variant?.priceDeltaCents ?? 0) + travelFeeCents
  return computePricing({
    basePriceCents: service.priceCents,
    variantDeltaCents: variant?.priceDeltaCents ?? 0,
    travelFeeCents,
    depositCents: suggestedDeposit(totalCents, settings.depositPercent),
  })
}

export function toAddressSnapshot(a: AddressDraft): AddressSnapshot {
  const opt = (v: string) => v.trim() || undefined
  return {
    street: a.street.trim(),
    exteriorNumber: a.exteriorNumber.trim(),
    interiorNumber: opt(a.interiorNumber),
    neighborhood: a.neighborhood.trim(),
    municipality: a.municipality.trim(),
    postalCode: a.postalCode.trim(),
    references: opt(a.references),
    mapUrl: opt(a.mapUrl),
  }
}

export function formatAddress(a: AddressSnapshot): string {
  const number = a.interiorNumber ? `${a.exteriorNumber} int. ${a.interiorNumber}` : a.exteriorNumber
  return `${a.street} ${number}, ${a.neighborhood}, ${a.municipality}, C.P. ${a.postalCode}`
}
