/**
 * Domain model for the L'Élixir de Miin studio demo.
 * Money is always stored as integer cents (MXN). Timestamps are ISO-8601 strings.
 */

export type ID = string
export type ISODateTime = string
/** Calendar date in `yyyy-MM-dd` form. */
export type ISODate = string
/** Wall-clock time in `HH:mm` form. */
export type TimeOfDay = string
export type Cents = number

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type AppointmentModality = "studio" | "home"

export interface BusinessSettings {
  name: string
  tagline: string
  currency: "MXN"
  locale: "es-MX"
  /** Stored for future use; the demo renders in the browser's local time zone. */
  timeZone: string
  timeFormat: "24h" | "12h"
  /** Grid bounds for the agenda. */
  agendaStart: TimeOfDay
  agendaEnd: TimeOfDay
  slotMinutes: 15 | 30
  modalities: Record<AppointmentModality, boolean>
  /** Default deposit percentage requested by the public portal (0–100). Demo policy. */
  depositPercent: number
  defaultTravelMinutes: number
  defaultTravelFeeCents: Cents
  bookingLeadMinutes: number
  bookingHorizonDays: number
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export type ServiceCategorySlug = "facial" | "body"

export interface ServiceCategory {
  id: ID
  slug: ServiceCategorySlug
  name: string
}

export interface ServiceVariant {
  id: ID
  name: string
  /** Extra price over the base service, in cents. */
  priceDeltaCents: Cents
  /** Extra minutes over the base duration. */
  durationDeltaMin: number
}

export interface Service {
  id: ID
  name: string
  categoryId: ID
  description: string
  priceCents: Cents
  durationMin: number
  prepMin: number
  cleanupMin: number
  modalities: AppointmentModality[]
  professionalIds: ID[]
  /** Eligible resources; one of them is required for in-studio appointments. Empty = none needed. */
  resourceIds: ID[]
  variants: ServiceVariant[]
  imageUrl?: string
  active: boolean
  publicVisible: boolean
  /** Name and price verified against the public site; durations and buffers are demo values. */
  verified: boolean
}

// ---------------------------------------------------------------------------
// People and resources
// ---------------------------------------------------------------------------

export interface TimeRange {
  start: TimeOfDay
  end: TimeOfDay
}

export interface ScheduleDay {
  enabled: boolean
  start: TimeOfDay
  end: TimeOfDay
  breaks: (TimeRange & { label: string })[]
}

export type ProfessionalSchedule = Record<Weekday, ScheduleDay>

export interface Professional {
  id: ID
  name: string
  initials: string
  color: string
  specialties: string[]
  serviceIds: ID[]
  schedule: ProfessionalSchedule
  modalities: AppointmentModality[]
  commissionPercent: number
  active: boolean
}

export type ResourceType = "cabin" | "bed" | "equipment" | "shared"

export interface Resource {
  id: ID
  name: string
  type: ResourceType
  exclusive: boolean
  capacity: number
  active: boolean
  notes: string
}

export type TimeBlockKind = "block" | "break" | "day_off" | "vacation" | "maintenance" | "cleaning"

export interface TimeBlock {
  id: ID
  kind: TimeBlockKind
  /** null = applies to every professional. */
  professionalId: ID | null
  /** When set, blocks only this resource. */
  resourceId: ID | null
  start: ISODateTime
  end: ISODateTime
  reason: string
  createdAt: ISODateTime
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------

export interface ClientAddress {
  id: ID
  label: string
  street: string
  exteriorNumber: string
  interiorNumber?: string
  neighborhood: string
  municipality: string
  postalCode: string
  references?: string
  mapUrl?: string
}

export interface AestheticProfile {
  skinType: string
  declaredAllergies: string
  sensitivities: string
  history: string
  declaredContraindications: string
  observations: string
  aftercare: string
  /** Demo prototype consents; not legal documents. */
  consents: { id: ID; title: string; acceptedAt: ISODateTime | null }[]
}

export interface Client {
  id: ID
  firstName: string
  lastName: string
  phone: string
  email?: string
  birthDate?: ISODate
  addresses: ClientAddress[]
  tags: string[]
  notes: string
  preferences: string
  aesthetic: AestheticProfile
  active: boolean
  createdAt: ISODateTime
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "arrived"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show"

export type PaymentStatus = "pending" | "deposit" | "partial" | "paid" | "refunded"

export type AppointmentSource = "web" | "whatsapp" | "instagram" | "manual" | "other"

export interface AppointmentStatusHistory {
  id: ID
  at: ISODateTime
  from: AppointmentStatus | null
  to: AppointmentStatus
  note: string
}

export interface AppointmentChange {
  id: ID
  at: ISODateTime
  description: string
}

export type AddressSnapshot = Omit<ClientAddress, "id" | "label">

/** Price snapshot taken at booking time so later catalog edits do not alter history. */
export interface AppointmentPricing {
  serviceName: string
  variantName: string | null
  /** Snapshot of a multi-service public booking; absent on existing appointments. */
  services?: { serviceId: ID; variantId: ID | null; name: string; variantName: string | null; priceCents: Cents }[]
  basePriceCents: Cents
  discountCents: Cents
  travelFeeCents: Cents
  totalCents: Cents
  depositCents: Cents
}

export interface Appointment {
  id: ID
  folio: string
  clientId: ID
  serviceId: ID
  variantId: ID | null
  professionalId: ID
  /** null for home visits or services without resource needs. */
  resourceId: ID | null
  modality: AppointmentModality
  address: AddressSnapshot | null
  travelMin: number
  start: ISODateTime
  end: ISODateTime
  prepMin: number
  cleanupMin: number
  status: AppointmentStatus
  paymentStatus: PaymentStatus
  source: AppointmentSource
  pricing: AppointmentPricing
  notes: string
  reminders: { whatsapp: boolean; email: boolean; hoursBefore: number; phoneTo?: string; emailTo?: string }
  statusHistory: AppointmentStatusHistory[]
  changes: AppointmentChange[]
  /** Idempotency key for public bookings: the same key never creates two appointments. */
  bookingKey: string | null
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export type PaymentMethod = "cash" | "transfer" | "card" | "other"
export type PaymentKind = "payment" | "refund"

export interface Payment {
  id: ID
  appointmentId: ID | null
  clientId: ID
  amountCents: Cents
  method: PaymentMethod
  kind: PaymentKind
  note: string
  /** Prevents double registration from double clicks or retries. */
  idempotencyKey: string
  createdAt: ISODateTime
}

// ---------------------------------------------------------------------------
// Database shape
// ---------------------------------------------------------------------------

export interface DemoDatabase {
  schemaVersion: number
  seededAt: ISODateTime
  settings: BusinessSettings
  categories: ServiceCategory[]
  services: Service[]
  professionals: Professional[]
  resources: Resource[]
  clients: Client[]
  appointments: Appointment[]
  timeBlocks: TimeBlock[]
  payments: Payment[]
  counters: { folio: number }
}

export type CollectionKey = Exclude<keyof DemoDatabase, "schemaVersion" | "seededAt" | "settings" | "counters">
