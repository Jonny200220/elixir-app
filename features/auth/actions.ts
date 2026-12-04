"use server"

import { redirect } from "next/navigation"
import { getServerClient } from "@/lib/supabase/server"

export interface SignInState {
  error: string | null
  email: string
}

/** Only same-origin relative paths, so `next` cannot redirect off-site. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : ""
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/agenda"
}

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) return { error: "Escribe tu correo y contraseña.", email }

  const supabase = await getServerClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    return { error: "Correo o contraseña incorrectos.", email }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, professional_id")
    .eq("id", data.user.id)
    .maybeSingle()
  const authorized = profile?.role === "admin" || (profile?.role === "worker" && Boolean(profile.professional_id))
  if (!authorized) {
    await supabase.auth.signOut()
    return { error: "Tu cuenta todavía no tiene acceso al estudio. Pide a la administración que te asigne un rol.", email }
  }

  redirect(safeNext(formData.get("next")))
}

export async function signOut() {
  const supabase = await getServerClient()
  await supabase.auth.signOut()
  redirect("/login")
}
