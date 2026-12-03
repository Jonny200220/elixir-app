import type { Metadata } from "next"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { BookingConfirmation } from "@/features/booking/components/booking-confirmation"

export const metadata: Metadata = {
  title: "Reserva confirmada",
  description: "Confirmación simulada de tu reserva en L'Élixir de Miin (portal de demostración).",
}

export default function ConfirmacionPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <BookingConfirmation />
    </Suspense>
  )
}
