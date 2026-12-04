import type { Conflict } from "@/lib/domain/availability"

/**
 * Server Actions return errors as values: thrown errors are masked in production
 * builds, and the UI needs the exact business message and conflicts.
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string; conflicts?: Conflict[] }
