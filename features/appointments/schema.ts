import { z } from "zod"
import type { AppointmentStatus, AppointmentSource } from "@/types/domain"

const money = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, "")) && Number(v.replace(/,/g, "")) >= 0), "Importe no válido")

export const appointmentFormSchema = z
  .object({
    clientMode: z.enum(["existing", "new"]),
    clientId: z.string(),
    firstName: z.string().trim(),
    lastName: z.string().trim(),
    phone: z.string().trim(),
    email: z.string().trim(),
    serviceId: z.string().min(1, "Selecciona un tratamiento"),
    variantId: z.string(),
    professionalId: z.string().min(1, "Selecciona una profesional"),
    resourceId: z.string(),
    modality: z.enum(["studio", "home"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"),
    time: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida"),
    durationMin: z.number().int().min(5, "Mínimo 5 minutos").max(600, "Máximo 10 horas"),
    street: z.string().trim(),
    exteriorNumber: z.string().trim(),
    interiorNumber: z.string().trim(),
    neighborhood: z.string().trim(),
    municipality: z.string().trim(),
    postalCode: z.string().trim(),
    references: z.string().trim(),
    mapUrl: z.string().trim(),
    travelMin: z.number().int().min(0).max(240),
    travelFee: money,
    price: money.refine((v) => v !== "", "Indica el precio"),
    discount: money,
    deposit: money,
    status: z.enum(["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show"]),
    source: z.enum(["web", "whatsapp", "instagram", "manual", "other"]),
    notes: z.string().max(1000),
    remWhatsapp: z.boolean(),
    remEmail: z.boolean(),
    remHours: z.number().int().min(1).max(168),
  })
  .superRefine((v, ctx) => {
    if (v.clientMode === "existing" && !v.clientId) {
      ctx.addIssue({ code: "custom", path: ["clientId"], message: "Selecciona un cliente" })
    }
    if (v.clientMode === "new") {
      if (!v.firstName) ctx.addIssue({ code: "custom", path: ["firstName"], message: "El nombre es obligatorio" })
      if (v.phone.replace(/\D/g, "").length < 10) ctx.addIssue({ code: "custom", path: ["phone"], message: "Teléfono de al menos 10 dígitos" })
      if (v.email && !z.email().safeParse(v.email).success) ctx.addIssue({ code: "custom", path: ["email"], message: "Correo no válido" })
    }
    if (v.modality === "home") {
      const required = [
        ["street", "Calle obligatoria"],
        ["exteriorNumber", "Número obligatorio"],
        ["neighborhood", "Colonia obligatoria"],
        ["municipality", "Municipio obligatorio"],
      ] as const
      for (const [key, message] of required) if (!v[key]) ctx.addIssue({ code: "custom", path: [key], message })
      if (!/^\d{5}$/.test(v.postalCode)) ctx.addIssue({ code: "custom", path: ["postalCode"], message: "CP de 5 dígitos" })
      if (v.mapUrl && !/^https?:\/\//.test(v.mapUrl)) ctx.addIssue({ code: "custom", path: ["mapUrl"], message: "Debe iniciar con http(s)://" })
    }
  })

export type AppointmentFormValues = z.infer<typeof appointmentFormSchema>

export const EDITABLE_STATUSES: AppointmentStatus[] = ["pending", "confirmed", "arrived", "in_progress"]
export const SOURCES: AppointmentSource[] = ["manual", "whatsapp", "instagram", "web", "other"]
