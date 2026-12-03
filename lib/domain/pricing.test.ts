import { describe, expect, it } from "vitest"
import { computePricing, PricingError } from "./pricing"
import { derivePaymentStatus, planPayment, PaymentError } from "./payments"
import { canTransition, nextStatuses } from "./appointment-status"
import type { Payment } from "@/types/domain"

describe("computePricing", () => {
  it("adds variant and travel fee, subtracts discount, keeps deposit", () => {
    const p = computePricing({ basePriceCents: 100000, variantDeltaCents: 20000, discountCents: 10000, travelFeeCents: 15000, depositCents: 30000 })
    expect(p.totalCents).toBe(125000)
    expect(p.balanceCents).toBe(95000)
  })

  it("rejects a discount larger than the subtotal", () => {
    expect(() => computePricing({ basePriceCents: 50000, discountCents: 60000 })).toThrow(PricingError)
  })

  it("rejects a deposit larger than the total (no negative balance)", () => {
    expect(() => computePricing({ basePriceCents: 50000, depositCents: 50001 })).toThrow(PricingError)
  })

  it("rejects negative or fractional cents", () => {
    expect(() => computePricing({ basePriceCents: -1 })).toThrow(PricingError)
    expect(() => computePricing({ basePriceCents: 10.5 })).toThrow(PricingError)
  })
})

function pay(amountCents: number, kind: Payment["kind"] = "payment", key = `k-${amountCents}-${kind}`): Payment {
  return { id: key, appointmentId: "apt-1", clientId: "cli-1", amountCents, method: "cash", kind, note: "", idempotencyKey: key, createdAt: "2026-12-07T10:00:00.000Z" }
}

describe("payments", () => {
  it("derives payment status from payments and deposit", () => {
    expect(derivePaymentStatus(100000, 30000, [])).toBe("pending")
    expect(derivePaymentStatus(100000, 30000, [pay(30000)])).toBe("deposit")
    expect(derivePaymentStatus(100000, 30000, [pay(50000)])).toBe("partial")
    expect(derivePaymentStatus(100000, 0, [pay(40000)])).toBe("partial")
    expect(derivePaymentStatus(100000, 30000, [pay(30000), pay(70000)])).toBe("paid")
    expect(derivePaymentStatus(100000, 0, [pay(100000), pay(100000, "refund")])).toBe("refunded")
  })

  it("returns the existing payment for a repeated idempotency key (no duplicates)", () => {
    const existing = [pay(30000, "payment", "same-key")]
    const plan = planPayment({ totalCents: 100000, payments: existing, amountCents: 30000, kind: "payment", idempotencyKey: "same-key" })
    expect(plan).toEqual({ duplicate: true, payment: existing[0] })
  })

  it("rejects payments above the outstanding balance", () => {
    expect(() =>
      planPayment({ totalCents: 100000, payments: [pay(80000)], amountCents: 30000, kind: "payment", idempotencyKey: "n" }),
    ).toThrow(PaymentError)
  })

  it("rejects refunds above the paid amount and non-positive amounts", () => {
    expect(() => planPayment({ totalCents: 100000, payments: [pay(10000)], amountCents: 20000, kind: "refund", idempotencyKey: "r" })).toThrow(PaymentError)
    expect(() => planPayment({ totalCents: 100000, payments: [], amountCents: 0, kind: "payment", idempotencyKey: "z" })).toThrow(PaymentError)
  })
})

describe("appointment status transitions", () => {
  it("follows the operational flow", () => {
    expect(canTransition("pending", "confirmed")).toBe(true)
    expect(canTransition("confirmed", "arrived")).toBe(true)
    expect(canTransition("arrived", "in_progress")).toBe(true)
    expect(canTransition("in_progress", "completed")).toBe(true)
  })

  it("blocks invalid jumps and terminal states", () => {
    expect(canTransition("pending", "completed")).toBe(false)
    expect(canTransition("completed", "cancelled")).toBe(false)
    expect(nextStatuses("cancelled")).toEqual([])
  })
})
