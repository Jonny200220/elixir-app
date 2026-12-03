import Link from "next/link"
import { DemoBadge } from "@/components/shared/empty-state"

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a
        href="#contenido-publico"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>
      <div role="note" className="border-b border-border bg-muted px-4 py-2 text-center text-xs text-muted-foreground">
        Portal de demostración · Datos simulados guardados solo en este navegador. No se envían mensajes ni se realizan cobros.
      </div>
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link href="/reservar" className="flex flex-col rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <span className="font-heading text-xl text-foreground sm:text-2xl">L&apos;Élixir de Miin</span>
            <span className="text-xs tracking-wide text-muted-foreground uppercase">Reserva tu ritual</span>
          </Link>
          <div className="flex items-center gap-3">
            <DemoBadge className="hidden sm:inline-flex">Portal de demostración</DemoBadge>
            <Link
              href="/agenda"
              className="rounded-md text-sm font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Ir al estudio
            </Link>
          </div>
        </div>
      </header>
      <main id="contenido-publico" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <p className="font-heading text-sm text-foreground">L&apos;Élixir de Miin</p>
          <p>Demostración de reservas en línea. Las citas creadas aquí aparecen en la agenda del estudio de este mismo navegador; no se sincronizan entre dispositivos.</p>
        </div>
      </footer>
    </div>
  )
}
