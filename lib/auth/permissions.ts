/**
 * Staff authorization rules (pure, shared by Server Actions, layouts and navigation).
 * Admin: everything. Worker: only their own agenda, appointments and attended clients.
 */
import type { ID } from "@/types/domain"

export type StaffRole = "admin" | "worker"

export interface Staff {
  userId: string
  email: string
  name: string
  role: StaffRole
  /** Required for workers: the professional whose agenda they own. */
  professionalId: ID | null
}

export const isAdmin = (staff: Staff) => staff.role === "admin"

/** Catalog, professionals, resources, settings and other admin modules. */
export const canManageCatalog = (staff: Staff) => isAdmin(staff)

/**
 * Every professional the appointment is (or would become) assigned to must be the
 * worker's own, so a worker can neither read nor move appointments of colleagues.
 */
export function canTouchAppointment(staff: Staff, professionalIds: ID[]): boolean {
  if (isAdmin(staff)) return true
  return staff.professionalId !== null && professionalIds.every((id) => id === staff.professionalId)
}

export function canManageTimeBlock(staff: Staff, block: { professionalId: ID | null; resourceId: ID | null }): boolean {
  if (isAdmin(staff)) return true
  return block.resourceId === null && block.professionalId !== null && block.professionalId === staff.professionalId
}

/** Studio sections available to workers. Everything else is admin-only. */
export const WORKER_PATHS = ["/agenda", "/reservaciones", "/clientes"] as const

export function canAccessPath(staff: Staff, pathname: string): boolean {
  if (isAdmin(staff)) return true
  return WORKER_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}
