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
  modality: null,
  address: emptyAddress,
  professionalId: "any",
  date: null,
  slot: null,
  contact: { firstName: "", lastName: "", phone: "", email: "", comments: "" },
}

export type DraftAction =
  | { type: "service"; serviceId: ID }
  | { type: "variant"; variantId: ID }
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
      if (state.serviceId === action.serviceId) return state
      return { ...state, serviceId: action.serviceId, variantId: null, modality: null, professionalId: "any", slot: null }
    case "variant":
      return { ...state, variantId: action.variantId, slot: null }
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

/** Step order of §12; the professional step is skipped when only one professional is eligible. */
export function visibleSteps(eligibleCount: number | null): StepId[] {
  const steps: StepId[] = ["service", "modality", "professional", "datetime", "contact", "summary"]
  return eligibleCount !== null && eligibleCount <= 1 ? steps.filter((s) => s !== "professional") : steps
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
