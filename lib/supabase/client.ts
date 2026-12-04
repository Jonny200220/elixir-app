"use client"

import { createBrowserClient } from "@supabase/ssr"
import type { Database } from "@/types/supabase"
import { supabasePublishableKey, supabaseUrl } from "./env"

let client: ReturnType<typeof createBrowserClient<Database>> | null = null

/** Browser client: reads run under RLS with the signed-in staff member's session. */
export function getBrowserClient() {
  client ??= createBrowserClient<Database>(supabaseUrl(), supabasePublishableKey())
  return client
}
