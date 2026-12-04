import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Caja" }

export default function Page() {
  return <PendingModule title="Caja" phase="fase 3 (Administración)" scope={["Apertura con fondo inicial, ingresos, egresos y retiros", "Desglose por método y cierre con efectivo esperado vs. contado", "Reflejo automático y único de los pagos registrados en citas"]} />
}
