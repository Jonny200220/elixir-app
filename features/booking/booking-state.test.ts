import { describe, expect, it } from "vitest"
import { combinedServiceTiming, visibleSteps } from "./booking-state"
import { createSeed } from "@/mocks/seed"

describe("public booking steps", () => {
  it("keeps professional selection hidden", () => {
    expect(visibleSteps()).toEqual(["service", "modality", "datetime", "contact", "summary"])
  })
})

describe("combined service timing", () => {
  it("adds every service duration and the buffers between consecutive services", () => {
    const services = createSeed(new Date("2026-12-07T15:00:00Z")).services
    expect(combinedServiceTiming(services, [
      { serviceId: "svc-detox-facial", variantId: null },
      { serviceId: "svc-dermapen-facial", variantId: "var-pdrn" },
    ])).toEqual({ durationMin: 190, prepMin: 0, cleanupMin: 15 })
  })
})
