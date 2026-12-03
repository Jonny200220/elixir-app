import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Fidelización" }

export default function Page() {
  return <PendingModule title="Fidelización" phase="fase 4 (Crecimiento)" scope={["Paquetes, bonos y sesiones disponibles/usadas", "Tarjetas regalo y recompensas", "Consumo de exactamente una sesión por cita completada"]} />
}
