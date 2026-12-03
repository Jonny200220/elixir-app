import type {
  BusinessSettings,
  Professional,
  ProfessionalSchedule,
  Resource,
  Service,
  ServiceCategory,
  ServiceVariant,
} from "@/types/domain"

/**
 * Catalog names, descriptions and prices verified against https://www.elixirdemiin.com/
 * on 2026-12-03. Durations, buffers, resources and professionals are DEMO values.
 */

export const settingsSeed: BusinessSettings = {
  name: "L'Élixir de Miin",
  tagline: "The Essence of Beauty",
  currency: "MXN",
  locale: "es-MX",
  timeZone: "America/Mexico_City",
  timeFormat: "24h",
  agendaStart: "08:00",
  agendaEnd: "20:00",
  slotMinutes: 15,
  modalities: { studio: true, home: true },
  depositPercent: 30,
  defaultTravelMinutes: 30,
  defaultTravelFeeCents: 15000,
  bookingLeadMinutes: 120,
  bookingHorizonDays: 45,
}

export const categoriesSeed: ServiceCategory[] = [
  { id: "cat-facial", slug: "facial", name: "Faciales" },
  { id: "cat-body", slug: "body", name: "Corporales" },
]

export const resourcesSeed: Resource[] = [
  { id: "res-cabin-1", name: "Cabina Facial", type: "cabin", exclusive: true, capacity: 1, active: true, notes: "Demo" },
  { id: "res-cabin-2", name: "Cabina Corporal", type: "cabin", exclusive: true, capacity: 1, active: true, notes: "Demo" },
  { id: "res-dermapen", name: "Equipo Dermapen", type: "equipment", exclusive: true, capacity: 1, active: true, notes: "Demo. Inventario de equipo; aún no se reserva por cita." },
  { id: "res-bed-portable", name: "Camilla portátil", type: "bed", exclusive: false, capacity: 1, active: true, notes: "Demo. Para servicios a domicilio." },
]

const variant = (id: string, name: string): ServiceVariant => ({ id, name, priceDeltaCents: 0, durationDeltaMin: 0 })

const FACIAL = ["res-cabin-1"]
const BODY = ["res-cabin-2"]
const PROS_ALL = ["pro-1", "pro-2"]

function service(s: Omit<Service, "modalities" | "variants" | "active" | "publicVisible" | "verified" | "prepMin" | "cleanupMin"> & Partial<Service>): Service {
  return {
    modalities: ["studio", "home"],
    variants: [],
    active: true,
    publicVisible: true,
    verified: true,
    prepMin: 0,
    cleanupMin: 0,
    ...s,
  }
}

export const servicesSeed: Service[] = [
  service({ id: "svc-glow-de-miin", name: "Glow de Miin", categoryId: "cat-facial", description: "Limpieza facial básica", priceCents: 86000, durationMin: 60, professionalIds: PROS_ALL, resourceIds: FACIAL }),
  service({ id: "svc-hydra-luxe", name: "Hydra Luxe", categoryId: "cat-facial", description: "Facial hidratante", priceCents: 105300, durationMin: 75, professionalIds: PROS_ALL, resourceIds: FACIAL }),
  service({ id: "svc-detox-facial", name: "Detox Facial", categoryId: "cat-facial", description: "Limpieza facial profunda", priceCents: 97000, durationMin: 90, cleanupMin: 10, professionalIds: ["pro-1"], resourceIds: FACIAL }),
  service({ id: "svc-silk-collagen-glow", name: "Silk Collagen Glow", categoryId: "cat-facial", description: "Hilos de colágeno", priceCents: 70000, durationMin: 60, professionalIds: ["pro-1"], resourceIds: FACIAL }),
  service({ id: "svc-elixir-homme", name: "Élixir Homme", categoryId: "cat-facial", description: "Facial para caballeros", priceCents: 76000, durationMin: 60, professionalIds: PROS_ALL, resourceIds: FACIAL }),
  service({
    id: "svc-dermapen-facial",
    name: "Dermapen Facial",
    categoryId: "cat-facial",
    description: "Microestimulación facial",
    priceCents: 100000,
    durationMin: 75,
    prepMin: 15,
    cleanupMin: 15,
    professionalIds: ["pro-1"],
    resourceIds: FACIAL,
    variants: [
      variant("var-pdrn", "PDRN de Salmón"),
      variant("var-despigmentante", "Despigmentante"),
      variant("var-lineas", "Líneas de expresión"),
      variant("var-post-acne", "Marcas post acné"),
      variant("var-bb-glow", "BB Glow"),
      variant("var-revitalizante", "Revitalizante"),
    ],
  }),
  service({ id: "svc-masaje-relajante", name: "Masaje Relajante", categoryId: "cat-body", description: "Bienestar corporal", priceCents: 60000, durationMin: 60, professionalIds: PROS_ALL, resourceIds: BODY }),
  service({ id: "svc-masaje-descontracturante", name: "Masaje Descontracturante", categoryId: "cat-body", description: "Alivio muscular", priceCents: 87000, durationMin: 60, professionalIds: PROS_ALL, resourceIds: BODY }),
  service({ id: "svc-piedras-calientes", name: "Masaje de Piedras Calientes", categoryId: "cat-body", description: "Relajación profunda", priceCents: 87000, durationMin: 75, prepMin: 15, cleanupMin: 10, professionalIds: ["pro-2"], resourceIds: BODY, modalities: ["studio"] }),
  service({ id: "svc-masaje-reductivo", name: "Masaje Reductivo", categoryId: "cat-body", description: "Moldeo corporal", priceCents: 110000, durationMin: 60, professionalIds: ["pro-2"], resourceIds: BODY }),
  service({ id: "svc-auriculoterapia", name: "Auriculoterapia", categoryId: "cat-body", description: "Balines", priceCents: 30000, durationMin: 30, professionalIds: PROS_ALL, resourceIds: ["res-cabin-1", "res-cabin-2"] }),
  service({
    id: "svc-dermapen-corporal",
    name: "Dermapen Corporal",
    categoryId: "cat-body",
    description: "Microestimulación corporal",
    priceCents: 80000,
    durationMin: 60,
    prepMin: 15,
    cleanupMin: 15,
    professionalIds: ["pro-1"],
    resourceIds: BODY,
    variants: [
      variant("var-estrias", "Tratamientos para estrías"),
      variant("var-alopecia", "Tratamientos para alopecia"),
      variant("var-cabello", "Fortalecimiento del cabello"),
    ],
  }),
]

const weekday = { enabled: true, start: "09:00", end: "19:00", breaks: [{ start: "14:00", end: "15:00", label: "Comida" }] }

const scheduleSeed = (overrides: Partial<ProfessionalSchedule> = {}): ProfessionalSchedule => ({
  0: { enabled: false, start: "10:00", end: "14:00", breaks: [] },
  1: weekday,
  2: weekday,
  3: weekday,
  4: weekday,
  5: weekday,
  6: { enabled: true, start: "10:00", end: "15:00", breaks: [] },
  ...overrides,
})

export const professionalsSeed: Professional[] = [
  {
    id: "pro-1",
    name: "Valeria Soto",
    initials: "VS",
    color: "#591E3E",
    specialties: ["Faciales", "Dermapen", "Masajes"],
    serviceIds: servicesSeed.filter((s) => s.professionalIds.includes("pro-1")).map((s) => s.id),
    schedule: scheduleSeed(),
    modalities: ["studio", "home"],
    commissionPercent: 35,
    active: true,
  },
  {
    id: "pro-2",
    name: "Camila Ríos",
    initials: "CR",
    color: "#8A5A44",
    specialties: ["Masajes", "Corporales"],
    serviceIds: servicesSeed.filter((s) => s.professionalIds.includes("pro-2")).map((s) => s.id),
    schedule: scheduleSeed({
      1: { enabled: true, start: "11:00", end: "20:00", breaks: [{ start: "15:00", end: "16:00", label: "Comida" }] },
      3: { enabled: false, start: "09:00", end: "19:00", breaks: [] },
    }),
    modalities: ["studio", "home"],
    commissionPercent: 30,
    active: true,
  },
]
