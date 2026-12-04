import "server-only"
import { AuthError } from "@/lib/auth/staff"
import { DomainError } from "@/mocks/repositories/appointment-ops"
import type { ActionResult } from "../result"
import { toDomainError } from "./working-set"

export class ForbiddenError extends Error {
  constructor(message = "No tienes permiso para realizar esta acción.") {
    super(message)
    this.name = "ForbiddenError"
  }
}

export function forbid(allowed: boolean, message?: string): asserts allowed {
  if (!allowed) throw new ForbiddenError(message)
}

/** Converts expected failures into values; unexpected ones are logged and hidden. */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message, conflicts: error.conflicts }
    if (error instanceof AuthError || error instanceof ForbiddenError) return { ok: false, error: error.message }
    const mapped = toDomainError(error)
    if (mapped) return { ok: false, error: mapped.message }
    console.error("[action] unexpected error", error)
    return { ok: false, error: "No se pudo guardar. Inténtalo de nuevo en unos segundos." }
  }
}

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`
