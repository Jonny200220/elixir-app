import "server-only"
import { createServerClient } from "@supabase/ssr"
import { io } from "next/cache"
import { cookies } from "next/headers"
import type { Database } from "@/types/supabase"
import { supabasePublishableKey, supabaseUrl } from "./env"

/** Server client bound to the request cookies (RLS applies as the signed-in user). */
export async function getServerClient() {
  const cookieStore = await cookies()
  // With partialPrefetching, cookies() can resolve during runtime prerendering. auth-js
  // reads Date.now() to check session expiry, so exclude the client from every prerender.
  await io()
  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  })
}
