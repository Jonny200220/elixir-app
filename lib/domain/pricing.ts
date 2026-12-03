import type { Cents } from "@/types/domain"

export class PricingError extends Error {}

export interface PricingInput {
  basePriceCents: Cents
  variantDeltaCents?: Cents
  discountCents?: Cents
  travelFeeCents?: Cents
  depositCents?: Cents
}

export interface PricingResult {
  subtotalCents: Cents
  discountCents: Cents
  travelFeeCents: Cents
  totalCents: Cents
  depositCents: Cents
  balanceCents: Cents
}

function assertCents(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new PricingError(`${label} debe ser un importe válido mayor o igual a cero.`)
  }
}

export function computePricing(input: PricingInput): PricingResult {
  const variantDeltaCents = input.variantDeltaCents ?? 0
  const discountCents = input.discountCents ?? 0
  const travelFeeCents = input.travelFeeCents ?? 0
  const depositCents = input.depositCents ?? 0

  assertCents(input.basePriceCents, "El precio")
  assertCents(variantDeltaCents, "El cargo de variante")
  assertCents(discountCents, "El descuento")
  assertCents(travelFeeCents, "El cargo de traslado")
  assertCents(depositCents, "El anticipo")

  const subtotalCents = input.basePriceCents + variantDeltaCents
  if (discountCents > subtotalCents) {
    throw new PricingError("El descuento no puede ser mayor que el precio del tratamiento.")
  }
  const totalCents = subtotalCents - discountCents + travelFeeCents
  if (depositCents > totalCents) {
    throw new PricingError("El anticipo no puede ser mayor que el total.")
  }
  return {
    subtotalCents,
    discountCents,
    travelFeeCents,
    totalCents,
    depositCents,
    balanceCents: totalCents - depositCents,
  }
}

/** Deposit suggested by a percentage policy, rounded to whole pesos. */
export function suggestedDeposit(totalCents: Cents, percent: number): Cents {
  if (percent <= 0) return 0
  return Math.min(totalCents, Math.round((totalCents * percent) / 100 / 100) * 100)
}
