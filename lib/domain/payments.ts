import type { Cents, Payment, PaymentKind, PaymentStatus } from "@/types/domain"

export class PaymentError extends Error {}

export function paidAmount(payments: Payment[]): Cents {
  return payments.reduce((sum, p) => sum + (p.kind === "refund" ? -p.amountCents : p.amountCents), 0)
}

export function derivePaymentStatus(totalCents: Cents, depositCents: Cents, payments: Payment[]): PaymentStatus {
  const net = paidAmount(payments)
  const hasRefund = payments.some((p) => p.kind === "refund")
  if (net <= 0) return hasRefund ? "refunded" : "pending"
  if (net >= totalCents) return "paid"
  if (depositCents > 0 && net === depositCents) return "deposit"
  return "partial"
}

export interface PaymentPlanInput {
  totalCents: Cents
  payments: Payment[]
  amountCents: Cents
  kind: PaymentKind
  idempotencyKey: string
}

export type PaymentPlan = { duplicate: true; payment: Payment } | { duplicate: false }

/**
 * Validates a payment before it is persisted. A repeated idempotency key returns the
 * existing payment instead of creating a second one.
 */
export function planPayment(input: PaymentPlanInput): PaymentPlan {
  const existing = input.payments.find((p) => p.idempotencyKey === input.idempotencyKey)
  if (existing) return { duplicate: true, payment: existing }

  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new PaymentError("El importe debe ser mayor a cero.")
  }
  const paid = paidAmount(input.payments)
  if (input.kind === "payment" && input.amountCents > input.totalCents - paid) {
    throw new PaymentError("El pago excede el saldo pendiente.")
  }
  if (input.kind === "refund" && input.amountCents > paid) {
    throw new PaymentError("El reembolso excede lo pagado.")
  }
  return { duplicate: false }
}
