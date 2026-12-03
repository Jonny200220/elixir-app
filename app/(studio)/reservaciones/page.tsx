import type { Metadata } from "next"
import { ReservationsView } from "@/features/appointments/components/reservations-view"

export const metadata: Metadata = { title: "Reservaciones" }

export default function ReservacionesPage() {
  return <ReservationsView />
}
