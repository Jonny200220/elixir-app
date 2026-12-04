import { describe, expect, it } from "vitest"
import { visibleSteps } from "./booking-state"

describe("public booking steps", () => {
  it("keeps professional selection hidden even when two professionals are eligible", () => {
    expect(visibleSteps(2)).toEqual(["service", "modality", "datetime", "contact", "summary"])
  })
})
