import type {
  Appointment,
  Professional,
  ProfessionalSchedule,
  Resource,
  Service,
  TimeBlock,
} from "@/types/domain"
import type { AvailabilityData } from "./availability"

/** Monday, 7 December 2026, in local time. */
export const MONDAY = new Date(2026, 11, 7)

export function at(hours: number, minutes = 0, day: Date = MONDAY): Date {
  const d = new Date(day)
  d.setHours(hours, minutes, 0, 0)
  return d
}

const workday = { enabled: true, start: "09:00", end: "19:00", breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] }
const off = { enabled: false, start: "09:00", end: "19:00", breaks: [] }

export const schedule: ProfessionalSchedule = {
  0: off,
  1: workday,
  2: workday,
  3: workday,
  4: workday,
  5: workday,
  6: { enabled: true, start: "10:00", end: "15:00", breaks: [] },
}

export function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: "pro-a",
    name: "Pro A",
    initials: "PA",
    color: "#591E3E",
    specialties: [],
    serviceIds: ["svc-facial", "svc-massage", "svc-buffered"],
    schedule,
    modalities: ["studio", "home"],
    commissionPercent: 30,
    active: true,
    ...overrides,
  }
}

export function makeService(overrides: Partial<Service> = {}): Service {
  return {
    id: "svc-facial",
    name: "Facial",
    categoryId: "cat-facial",
    description: "",
    priceCents: 86000,
    durationMin: 60,
    prepMin: 0,
    cleanupMin: 0,
    modalities: ["studio", "home"],
    professionalIds: ["pro-a", "pro-b"],
    resourceIds: ["res-1"],
    variants: [],
    active: true,
    publicVisible: true,
    verified: true,
    ...overrides,
  }
}

export function makeResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: "res-1",
    name: "Cabina 1",
    type: "cabin",
    exclusive: true,
    capacity: 1,
    active: true,
    notes: "",
    ...overrides,
  }
}

export function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  const start = at(10)
  const end = at(11)
  return {
    id: "apt-1",
    folio: "EM-0001",
    clientId: "cli-1",
    serviceId: "svc-facial",
    variantId: null,
    professionalId: "pro-a",
    resourceId: "res-1",
    modality: "studio",
    address: null,
    travelMin: 0,
    start: start.toISOString(),
    end: end.toISOString(),
    prepMin: 0,
    cleanupMin: 0,
    status: "confirmed",
    paymentStatus: "pending",
    source: "manual",
    pricing: {
      serviceName: "Facial",
      variantName: null,
      basePriceCents: 86000,
      discountCents: 0,
      travelFeeCents: 0,
      totalCents: 86000,
      depositCents: 0,
    },
    notes: "",
    reminders: { whatsapp: true, email: false, hoursBefore: 24 },
    statusHistory: [],
    changes: [],
    bookingKey: null,
    createdAt: start.toISOString(),
    updatedAt: start.toISOString(),
    ...overrides,
  }
}

export function makeBlock(overrides: Partial<TimeBlock> = {}): TimeBlock {
  return {
    id: "blk-1",
    kind: "block",
    professionalId: "pro-a",
    resourceId: null,
    start: at(16).toISOString(),
    end: at(17).toISOString(),
    reason: "Bloqueo",
    createdAt: at(8).toISOString(),
    ...overrides,
  }
}

export function makeData(overrides: Partial<AvailabilityData> = {}): AvailabilityData {
  return {
    services: [
      makeService(),
      makeService({ id: "svc-massage", name: "Masaje", resourceIds: ["res-2"] }),
      makeService({ id: "svc-buffered", name: "Con buffers", prepMin: 15, cleanupMin: 15 }),
    ],
    professionals: [makeProfessional(), makeProfessional({ id: "pro-b", name: "Pro B", initials: "PB" })],
    resources: [makeResource(), makeResource({ id: "res-2", name: "Cabina 2" })],
    appointments: [],
    timeBlocks: [],
    ...overrides,
  }
}
