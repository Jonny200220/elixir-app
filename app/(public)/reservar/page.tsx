import type { Metadata } from "next"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { BookingWizard } from "@/features/booking/components/booking-wizard"

export const metadata: Metadata = {
  title: "Reservar un ritual",
  description: "Reserva en línea un ritual facial o corporal en L'Élixir de Miin (portal de demostración).",
}

export default function ReservarPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl text-foreground sm:text-4xl">Reserva tu ritual</h1>
        <p className="text-muted-foreground">Elige tu tratamiento, el día y la hora que prefieras. Te tomará menos de dos minutos.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <BookingWizard />
      </Suspense>
    </div>
  )
}
