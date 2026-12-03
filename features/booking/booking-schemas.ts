import { z } from "zod"

const required = (label: string) => z.string().trim().min(1, `${label} es obligatorio.`)

export const addressSchema = z.object({
  street: required("La calle"),
  exteriorNumber: required("El número exterior"),
  interiorNumber: z.string(),
  neighborhood: required("La colonia"),
  municipality: required("El municipio"),
  postalCode: z.string().trim().regex(/^\d{5}$/, "El código postal debe tener 5 dígitos."),
  references: z.string(),
  mapUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Ingresa un enlace válido (https://…)." })]),
})

export const contactSchema = z.object({
  firstName: required("El nombre"),
  lastName: required("El apellido"),
  phone: z
    .string()
    .trim()
    .refine((v) => v.replace(/\D/g, "").length >= 10, "El teléfono debe tener al menos 10 dígitos."),
  email: z.union([z.literal(""), z.email("Ingresa un correo válido.")]),
  comments: z.string().max(500, "Los comentarios admiten hasta 500 caracteres."),
})

export type FieldErrors = Record<string, string>

/** Validates `value` and returns the first message per field (empty when valid). */
export function fieldErrors(schema: z.ZodType, value: unknown): FieldErrors {
  const result = schema.safeParse(value)
  if (result.success) return {}
  const errors: FieldErrors = {}
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "_")
    errors[key] ??= issue.message
  }
  return errors
}
