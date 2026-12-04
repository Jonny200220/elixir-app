import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/types/supabase"
import { supabaseUrl } from "./env"

let admin: ReturnType<typeof createClient<Database>> | null = null

/**
 * Privileged client (bypasses RLS). Only for Server Actions that have already
 * authenticated and authorized the caller, or that serve the public booking portal
 * with sanitized output. Never import from client code.
 */
export function getAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) throw new Error("Missing environment variable SUPABASE_SECRET_KEY (server-only).")
  admin ??= createClient<Database>(supabaseUrl(), secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return admin
}
