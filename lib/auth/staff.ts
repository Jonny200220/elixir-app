import "server-only"
import { getServerClient } from "@/lib/supabase/server"
import type { Staff } from "./permissions"

export class AuthError extends Error {
  constructor(message = "Tu sesión expiró o no tienes acceso. Inicia sesión de nuevo.") {
    super(message)
    this.name = "AuthError"
  }
}

/**
 * Data Access Layer entry point: verifies the session JWT (getClaims) and loads the
 * staff profile. Returns null for anonymous users and for accounts without a role.
 * The role comes from public.profiles, never from user-editable metadata.
 */
export async function getStaff(): Promise<Staff | null> {
  const supabase = await getServerClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return null
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, professional_id")
    .eq("id", userId)
    .maybeSingle()
  if (!profile || (profile.role !== "admin" && profile.role !== "worker")) return null
  if (profile.role === "worker" && !profile.professional_id) return null
  const email = typeof data.claims.email === "string" ? data.claims.email : ""
  return {
    userId,
    email,
    name: profile.full_name || email,
    role: profile.role,
    professionalId: profile.professional_id,
  }
}

/** For Server Actions: throws instead of redirecting. */
export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff()
  if (!staff) throw new AuthError()
  return staff
}
