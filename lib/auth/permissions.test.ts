import { describe, expect, it } from "vitest"
import {
  canAccessPath,
  canManageCatalog,
  canTouchAppointment,
  canManageTimeBlock,
  type Staff,
} from "./permissions"

const admin: Staff = { userId: "u1", email: "a@x.mx", name: "Admin", role: "admin", professionalId: null }
const worker: Staff = { userId: "u2", email: "w@x.mx", name: "Ana", role: "worker", professionalId: "pro-1" }

describe("staff permissions", () => {
  it("lets only admins manage catalog, professionals, resources and settings", () => {
    expect(canManageCatalog(admin)).toBe(true)
    expect(canManageCatalog(worker)).toBe(false)
  })

  it("lets a worker touch only appointments that stay assigned to them", () => {
    expect(canTouchAppointment(worker, ["pro-1"])).toBe(true)
    expect(canTouchAppointment(worker, ["pro-1", "pro-2"])).toBe(false) // reassigning away
    expect(canTouchAppointment(worker, ["pro-2"])).toBe(false)
    expect(canTouchAppointment(admin, ["pro-2", "pro-3"])).toBe(true)
  })

  it("lets a worker block only their own time, never a resource or the whole team", () => {
    expect(canManageTimeBlock(worker, { professionalId: "pro-1", resourceId: null })).toBe(true)
    expect(canManageTimeBlock(worker, { professionalId: null, resourceId: null })).toBe(false)
    expect(canManageTimeBlock(worker, { professionalId: "pro-1", resourceId: "res-1" })).toBe(false)
    expect(canManageTimeBlock(worker, { professionalId: "pro-2", resourceId: null })).toBe(false)
    expect(canManageTimeBlock(admin, { professionalId: null, resourceId: "res-1" })).toBe(true)
  })

  it("keeps workers on their agenda, reservations and clients", () => {
    for (const path of ["/agenda", "/reservaciones", "/clientes", "/clientes/cli-1"]) {
      expect(canAccessPath(worker, path)).toBe(true)
    }
    for (const path of ["/dashboard", "/tratamientos", "/profesionales", "/recursos", "/configuracion", "/ventas"]) {
      expect(canAccessPath(worker, path)).toBe(false)
      expect(canAccessPath(admin, path)).toBe(true)
    }
  })
})
