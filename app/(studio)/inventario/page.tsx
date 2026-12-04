import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Inventario" }

export default function Page() {
  return <PendingModule title="Inventario" phase="fase 3 (Administración)" scope={["Productos e insumos ficticios con SKU, existencias y mínimos", "Entradas, salidas, ajustes, historial y alertas", "Consumo idempotente de insumos vinculados a tratamientos"]} />
}
