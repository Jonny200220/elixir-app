/**
 * Pure conversions between Postgres rows (snake_case, jsonb) and the domain model
 * in types/domain.ts. Shared by browser reads, Server Actions and the seed script.
 */
import type { Json, Tables, TablesInsert } from "@/types/supabase"
import type {
  AestheticProfile,
  Appointment,
  AppointmentModality,
  BusinessSettings,
  Client,
  ClientAddress,
  Payment,
  Professional,
  ProfessionalSchedule,
  Resource,
  Service,
  ServiceCategory,
  ServiceVariant,
  TimeBlock,
} from "@/types/domain"

const json = (value: unknown) => value as NonNullable<Json>
const iso = (value: string) => new Date(value).toISOString()

export const toSettings = (row: Pick<Tables<"settings">, "data">) => row.data as unknown as BusinessSettings

export const toCategory = (row: Tables<"service_categories">): ServiceCategory => ({
  id: row.id,
  slug: row.slug as ServiceCategory["slug"],
  name: row.name,
})
export const fromCategory = (c: ServiceCategory): TablesInsert<"service_categories"> => ({ id: c.id, slug: c.slug, name: c.name })

export const toService = (row: Tables<"services">): Service => ({
  id: row.id,
  name: row.name,
  categoryId: row.category_id,
  description: row.description,
  priceCents: row.price_cents,
  durationMin: row.duration_min,
  prepMin: row.prep_min,
  cleanupMin: row.cleanup_min,
  modalities: row.modalities as AppointmentModality[],
  professionalIds: row.professional_ids,
  resourceIds: row.resource_ids,
  variants: row.variants as unknown as ServiceVariant[],
  imageUrl: row.image_url ?? undefined,
  active: row.active,
  publicVisible: row.public_visible,
  verified: row.verified,
})
export const fromService = (s: Service): TablesInsert<"services"> => ({
  id: s.id,
  name: s.name,
  category_id: s.categoryId,
  description: s.description,
  price_cents: s.priceCents,
  duration_min: s.durationMin,
  prep_min: s.prepMin,
  cleanup_min: s.cleanupMin,
  modalities: s.modalities,
  professional_ids: s.professionalIds,
  resource_ids: s.resourceIds,
  variants: json(s.variants),
  image_url: s.imageUrl ?? null,
  active: s.active,
  public_visible: s.publicVisible,
  verified: s.verified,
})

export const toProfessional = (row: Tables<"professionals">): Professional => ({
  id: row.id,
  name: row.name,
  initials: row.initials,
  color: row.color,
  specialties: row.specialties,
  serviceIds: row.service_ids,
  schedule: row.schedule as unknown as ProfessionalSchedule,
  modalities: row.modalities as AppointmentModality[],
  commissionPercent: Number(row.commission_percent),
  active: row.active,
})
export const fromProfessional = (p: Professional): TablesInsert<"professionals"> => ({
  id: p.id,
  name: p.name,
  initials: p.initials,
  color: p.color,
  specialties: p.specialties,
  service_ids: p.serviceIds,
  schedule: json(p.schedule),
  modalities: p.modalities,
  commission_percent: p.commissionPercent,
  active: p.active,
})

export const toResource = (row: Tables<"resources">): Resource => ({
  id: row.id,
  name: row.name,
  type: row.type as Resource["type"],
  exclusive: row.exclusive,
  capacity: row.capacity,
  active: row.active,
  notes: row.notes,
})
export const fromResource = (r: Resource): TablesInsert<"resources"> => ({
  id: r.id,
  name: r.name,
  type: r.type,
  exclusive: r.exclusive,
  capacity: r.capacity,
  active: r.active,
  notes: r.notes,
})

export const toTimeBlock = (row: Tables<"time_blocks">): TimeBlock => ({
  id: row.id,
  kind: row.kind as TimeBlock["kind"],
  professionalId: row.professional_id,
  resourceId: row.resource_id,
  start: iso(row.start_at),
  end: iso(row.end_at),
  reason: row.reason,
  createdAt: iso(row.created_at),
})
export const fromTimeBlock = (b: TimeBlock): TablesInsert<"time_blocks"> => ({
  id: b.id,
  kind: b.kind,
  professional_id: b.professionalId,
  resource_id: b.resourceId,
  start_at: b.start,
  end_at: b.end,
  reason: b.reason,
  created_at: b.createdAt,
})

export const toClient = (row: Tables<"clients">): Client => ({
  id: row.id,
  firstName: row.first_name,
  lastName: row.last_name,
  phone: row.phone,
  email: row.email ?? undefined,
  birthDate: row.birth_date ?? undefined,
  addresses: row.addresses as unknown as ClientAddress[],
  tags: row.tags,
  notes: row.notes,
  preferences: row.preferences,
  aesthetic: row.aesthetic as unknown as AestheticProfile,
  active: row.active,
  createdAt: iso(row.created_at),
})
export const fromClient = (c: Client): TablesInsert<"clients"> => ({
  id: c.id,
  first_name: c.firstName,
  last_name: c.lastName,
  phone: c.phone,
  email: c.email ?? null,
  birth_date: c.birthDate || null,
  addresses: json(c.addresses),
  tags: c.tags,
  notes: c.notes,
  preferences: c.preferences,
  aesthetic: json(c.aesthetic),
  active: c.active,
  created_at: c.createdAt,
})

export const toAppointment = (row: Tables<"appointments">): Appointment => ({
  id: row.id,
  folio: row.folio,
  clientId: row.client_id,
  serviceId: row.service_id,
  variantId: row.variant_id,
  professionalId: row.professional_id,
  resourceId: row.resource_id,
  modality: row.modality as AppointmentModality,
  address: (row.address as unknown as Appointment["address"]) ?? null,
  travelMin: row.travel_min,
  start: iso(row.start_at),
  end: iso(row.end_at),
  prepMin: row.prep_min,
  cleanupMin: row.cleanup_min,
  status: row.status as Appointment["status"],
  paymentStatus: row.payment_status as Appointment["paymentStatus"],
  source: row.source as Appointment["source"],
  pricing: row.pricing as unknown as Appointment["pricing"],
  notes: row.notes,
  reminders: row.reminders as unknown as Appointment["reminders"],
  statusHistory: row.status_history as unknown as Appointment["statusHistory"],
  changes: row.changes as unknown as Appointment["changes"],
  bookingKey: row.booking_key,
  createdAt: iso(row.created_at),
  updatedAt: iso(row.updated_at),
})
export const fromAppointment = (a: Appointment): TablesInsert<"appointments"> => ({
  id: a.id,
  folio: a.folio,
  client_id: a.clientId,
  service_id: a.serviceId,
  variant_id: a.variantId,
  professional_id: a.professionalId,
  resource_id: a.resourceId,
  modality: a.modality,
  address: a.address ? json(a.address) : null,
  travel_min: a.travelMin,
  start_at: a.start,
  end_at: a.end,
  prep_min: a.prepMin,
  cleanup_min: a.cleanupMin,
  status: a.status,
  payment_status: a.paymentStatus,
  source: a.source,
  pricing: json(a.pricing),
  notes: a.notes,
  reminders: json(a.reminders),
  status_history: json(a.statusHistory),
  changes: json(a.changes),
  booking_key: a.bookingKey,
  created_at: a.createdAt,
  updated_at: a.updatedAt,
})

export const toPayment = (row: Tables<"payments">): Payment => ({
  id: row.id,
  appointmentId: row.appointment_id,
  clientId: row.client_id,
  amountCents: row.amount_cents,
  method: row.method as Payment["method"],
  kind: row.kind as Payment["kind"],
  note: row.note,
  idempotencyKey: row.idempotency_key,
  createdAt: iso(row.created_at),
})
export const fromPayment = (p: Payment): TablesInsert<"payments"> => ({
  id: p.id,
  appointment_id: p.appointmentId,
  client_id: p.clientId,
  amount_cents: p.amountCents,
  method: p.method,
  kind: p.kind,
  note: p.note,
  idempotency_key: p.idempotencyKey,
  created_at: p.createdAt,
})
