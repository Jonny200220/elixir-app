import { addDays, startOfDay } from "date-fns"
import type {
  AestheticProfile,
  Appointment,
  AppointmentSource,
  AppointmentStatus,
  Client,
  DemoDatabase,
  Payment,
  PaymentMethod,
  TimeBlock,
} from "@/types/domain"
import { findAvailableSlots, serviceTiming, timeOnDate, type AvailabilityData } from "@/lib/domain/availability"
import { computePricing, suggestedDeposit } from "@/lib/domain/pricing"
import { derivePaymentStatus } from "@/lib/domain/payments"
import { categoriesSeed, professionalsSeed, resourcesSeed, servicesSeed, settingsSeed } from "./catalog"

export const SCHEMA_VERSION = 1

/** Small deterministic PRNG so every reset produces the same demo shape. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST = ["Ana", "Lucía", "Mariana", "Fernanda", "Sofía", "Daniela", "Regina", "Paola", "Andrea", "Ximena", "Renata", "Carlos", "Diego", "Isabel", "Natalia", "Gabriela", "Elena", "Jimena"]
const LAST = ["Herrera", "Mendoza", "Castillo", "Navarro", "Vega", "Romero", "Aguilar", "Ortega", "Delgado", "Cruz", "Ramos", "Flores", "Medina", "Guerrero", "Salinas", "Campos", "Rojas", "Luna"]
const TAGS = ["Frecuente", "Nueva", "VIP", "Domicilio", "Cumpleaños del mes"]

export function emptyAesthetic(): AestheticProfile {
  return {
    skinType: "",
    declaredAllergies: "",
    sensitivities: "",
    history: "",
    declaredContraindications: "",
    observations: "",
    aftercare: "",
    consents: [
      { id: "consent-general", title: "Consentimiento general de tratamiento (demo)", acceptedAt: null },
      { id: "consent-photos", title: "Uso de fotografías antes/después (demo)", acceptedAt: null },
    ],
  }
}

export const formatFolio = (n: number) => `EM-${String(n).padStart(4, "0")}`

export function createSeed(now: Date = new Date()): DemoDatabase {
  const rand = mulberry32(20261203)
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]
  const today = startOfDay(now)
  const iso = (d: Date) => d.toISOString()

  const clients: Client[] = FIRST.map((first, i) => {
    const createdAt = addDays(today, -120 + i * 5)
    const aesthetic = emptyAesthetic()
    if (i % 3 === 0) {
      aesthetic.skinType = pick(["Mixta", "Seca", "Grasa", "Sensible"])
      aesthetic.observations = "Datos ficticios de demostración."
    }
    return {
      id: `cli-${i + 1}`,
      firstName: first,
      lastName: LAST[i],
      phone: `55 0000 ${String(1000 + i * 37).slice(-4)}`,
      email: i % 2 === 0 ? `${first.toLowerCase()}.demo${i + 1}@example.com` : undefined,
      birthDate: `199${i % 10}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
      addresses:
        i % 4 === 0
          ? [
              {
                id: `addr-${i + 1}`,
                label: "Casa",
                street: "Calle Ficticia",
                exteriorNumber: String(100 + i),
                neighborhood: "Colonia Demo",
                municipality: "Puebla",
                postalCode: "72000",
                references: "Dirección de demostración",
              },
            ]
          : [],
      tags: i % 5 === 0 ? ["Frecuente"] : i % 7 === 0 ? ["VIP"] : [pick(TAGS)],
      notes: "",
      preferences: i % 2 === 0 ? "Prefiere horario matutino." : "",
      aesthetic,
      active: true,
      createdAt: iso(createdAt),
    }
  })

  const timeBlocks: TimeBlock[] = [
    {
      id: "blk-vacation-pro-2",
      kind: "vacation",
      professionalId: "pro-2",
      resourceId: null,
      start: iso(addDays(today, 9)),
      end: iso(addDays(today, 10)),
      reason: "Vacaciones (demo)",
      createdAt: iso(today),
    },
    {
      id: "blk-maintenance-cabin-2",
      kind: "maintenance",
      professionalId: null,
      resourceId: "res-cabin-2",
      start: iso(timeOnDate(addDays(today, 2), "16:00")),
      end: iso(timeOnDate(addDays(today, 2), "18:00")),
      reason: "Mantenimiento de cabina (demo)",
      createdAt: iso(today),
    },
    {
      id: "blk-training",
      kind: "block",
      professionalId: null,
      resourceId: null,
      start: iso(timeOnDate(addDays(today, 4), "17:00")),
      end: iso(timeOnDate(addDays(today, 4), "19:00")),
      reason: "Capacitación interna (demo)",
      createdAt: iso(today),
    },
  ]

  const data: AvailabilityData = {
    services: servicesSeed,
    professionals: professionalsSeed,
    resources: resourcesSeed,
    appointments: [],
    timeBlocks,
  }

  const payments: Payment[] = []
  let folio = 0
  const sources: AppointmentSource[] = ["web", "whatsapp", "whatsapp", "instagram", "manual", "manual", "other"]
  const methods: PaymentMethod[] = ["cash", "card", "transfer", "card"]

  for (let offset = -28; offset <= 14; offset++) {
    const day = addDays(today, offset)
    const perDay = 2 + Math.floor(rand() * 4)
    for (let k = 0; k < perDay; k++) {
      const service = pick(servicesSeed)
      const variantId = service.variants.length ? pick(service.variants).id : null
      const modality = service.modalities.includes("home") && rand() < 0.15 ? "home" : "studio"
      const travelMin = modality === "home" ? settingsSeed.defaultTravelMinutes : 0
      const slots = findAvailableSlots(data, {
        serviceId: service.id,
        variantId,
        modality,
        professionalId: "any",
        date: day,
        stepMin: 30,
        travelMin,
        now: addDays(today, -60),
      })
      if (slots.length === 0) continue
      const slot = slots[Math.floor(rand() * slots.length)]
      const client = pick(clients)
      const timing = serviceTiming(service, variantId)
      const travelFeeCents = modality === "home" ? settingsSeed.defaultTravelFeeCents : 0
      const discountCents = rand() < 0.1 ? 10000 : 0
      const base = computePricing({ basePriceCents: service.priceCents, discountCents, travelFeeCents })
      const depositCents = rand() < 0.5 ? suggestedDeposit(base.totalCents, settingsSeed.depositPercent) : 0
      const pricing = computePricing({ basePriceCents: service.priceCents, discountCents, travelFeeCents, depositCents })

      let status: AppointmentStatus
      const r = rand()
      if (offset < 0) status = r < 0.8 ? "completed" : r < 0.9 ? "no_show" : "cancelled"
      else if (offset === 0) status = slot.start < now ? (r < 0.5 ? "completed" : "in_progress") : r < 0.7 ? "confirmed" : "pending"
      else status = r < 0.65 ? "confirmed" : r < 0.92 ? "pending" : "cancelled"

      folio += 1
      const id = `apt-seed-${folio}`
      const createdAt = iso(addDays(slot.start, -3))
      const appointment: Appointment = {
        id,
        folio: formatFolio(folio),
        clientId: client.id,
        serviceId: service.id,
        variantId,
        professionalId: slot.professionalId,
        resourceId: slot.resourceId,
        modality,
        address:
          modality === "home"
            ? {
                street: "Calle Ficticia",
                exteriorNumber: "123",
                neighborhood: "Colonia Demo",
                municipality: "Puebla",
                postalCode: "72000",
                references: "Dirección de demostración",
              }
            : null,
        travelMin,
        start: iso(slot.start),
        end: iso(slot.end),
        prepMin: timing.prepMin,
        cleanupMin: timing.cleanupMin,
        status,
        paymentStatus: "pending",
        source: pick(sources),
        pricing: {
          serviceName: service.name,
          variantName: service.variants.find((v) => v.id === variantId)?.name ?? null,
          basePriceCents: service.priceCents,
          discountCents,
          travelFeeCents,
          totalCents: pricing.totalCents,
          depositCents,
        },
        notes: "",
        reminders: { whatsapp: true, email: false, hoursBefore: 24 },
        statusHistory: [{ id: `${id}-h0`, at: createdAt, from: null, to: status, note: "Datos de demostración" }],
        changes: [],
        bookingKey: null,
        createdAt,
        updatedAt: createdAt,
      }

      const apptPayments: Payment[] = []
      if (depositCents > 0 && status !== "cancelled") {
        apptPayments.push({
          id: `pay-${id}-dep`,
          appointmentId: id,
          clientId: client.id,
          amountCents: depositCents,
          method: "transfer",
          kind: "payment",
          note: "Anticipo",
          idempotencyKey: `seed-${id}-dep`,
          createdAt,
        })
      }
      if (status === "completed") {
        const remaining = pricing.totalCents - depositCents
        if (remaining > 0) {
          apptPayments.push({
            id: `pay-${id}-bal`,
            appointmentId: id,
            clientId: client.id,
            amountCents: remaining,
            method: pick(methods),
            kind: "payment",
            note: "Liquidación",
            idempotencyKey: `seed-${id}-bal`,
            createdAt: appointment.end,
          })
        }
      }
      appointment.paymentStatus = derivePaymentStatus(pricing.totalCents, depositCents, apptPayments)
      payments.push(...apptPayments)
      data.appointments.push(appointment)
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: iso(now),
    settings: settingsSeed,
    categories: categoriesSeed,
    services: servicesSeed,
    professionals: professionalsSeed,
    resources: resourcesSeed,
    clients,
    appointments: data.appointments,
    timeBlocks,
    payments,
    counters: { folio },
  }
}
