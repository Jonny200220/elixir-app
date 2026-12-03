import { format } from "date-fns"
import { es } from "date-fns/locale"
import type { Cents } from "@/types/domain"

const currency = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 })

export const formatMoney = (cents: Cents): string => currency.format(cents / 100)

/** Parses a user-entered peso amount ("1,053.50") into integer cents. Returns NaN when invalid. */
export function pesosToCents(value: string | number): Cents {
  const n = typeof value === "number" ? value : Number(String(value).replace(/[,$\s]/g, ""))
  if (!Number.isFinite(n)) return Number.NaN
  return Math.round(n * 100)
}

export const centsToPesos = (cents: Cents): number => cents / 100

export const formatDate = (date: Date | string, pattern = "d 'de' MMMM yyyy") =>
  format(typeof date === "string" ? new Date(date) : date, pattern, { locale: es })

export const formatTime = (date: Date | string) => format(typeof date === "string" ? new Date(date) : date, "HH:mm")

export const formatDateTime = (date: Date | string) => formatDate(date, "EEE d MMM yyyy, HH:mm")

export const toDateInput = (date: Date) => format(date, "yyyy-MM-dd")
export const toTimeInput = (date: Date) => format(date, "HH:mm")

export function fromDateTimeInputs(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number)
  const [h, min] = time.split(":").map(Number)
  return new Date(y, m - 1, d, h, min, 0, 0)
}

export const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`.trim()

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("")
}
