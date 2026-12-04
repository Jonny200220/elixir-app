import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Reportes" }

export default function Page() {
  return <PendingModule title="Reportes" phase="fase 4 (Crecimiento)" scope={["Ingresos, citas, cancelaciones, inasistencias y ocupación", "Filtros por periodo, profesional y categoría con comparación", "Exportación CSV local con campos escapados"]} />
}
