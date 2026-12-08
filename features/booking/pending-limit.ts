import "server-only"
import type { getAdminClient } from "@/lib/supabase/admin"
import { check } from "@/lib/data/server/working-set"
import { DomainError } from "@/mocks/repositories/appointment-ops"

/**
 * Pending web bookings block their slot until the studio answers, so one phone may
 * only hold a few at once. shortcut: a new phone number per request bypasses this;
 * pair it with a rate-limit rule at the hosting firewall.
 */
export const MAX_PENDING_WEB_BOOKINGS = 2

export async function assertPendingBookingLimit(admin: ReturnType<typeof getAdminClient>, phone: string, bookingKey: string, now: Date) {
  // A retry of a booking that already exists must keep returning it.
  if (check(await admin.from("appointments").select("id").eq("booking_key", bookingKey).maybeSingle())) return
  const client = check(await admin.from("clients").select("id").eq("phone_digits", phone.replace(/\D/g, "")).maybeSingle())
  if (!client) return
  const { count, error } = await admin
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("client_id", client.id)
    .eq("status", "pending")
    .gt("end_at", now.toISOString())
  if (error) throw error
  if ((count ?? 0) >= MAX_PENDING_WEB_BOOKINGS) {
    throw new DomainError("Ya tienes reservas pendientes de confirmar. Espera la respuesta del estudio o contáctanos para agendar otra.")
  }
}
