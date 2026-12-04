import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { LoginForm } from "@/features/auth/components/login-form"

export const metadata: Metadata = { title: "Iniciar sesión · L'Élixir de Miin" }

export default function LoginPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <div className="flex flex-col gap-1 text-center">
          <h1 className="font-heading text-3xl">L&apos;Élixir de Miin</h1>
          <p className="text-sm text-muted-foreground">Acceso para el equipo del estudio</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <Suspense fallback={<Skeleton className="h-52 w-full" />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          ¿Quieres agendar una cita?{" "}
          <Link href="/reservar" className="font-medium text-foreground underline-offset-4 hover:underline">
            Reserva aquí
          </Link>
        </p>
      </div>
    </main>
  )
}
