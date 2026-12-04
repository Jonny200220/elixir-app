import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Ventas" }

export default function Page() {
  return <PendingModule title="Ventas" phase="fase 3 (Administración)" scope={["Registro de tratamientos, productos, paquetes, anticipos y liquidaciones", "Folio, conceptos, subtotal, descuento, total, pagado y saldo", "Distinción entre venta, pago y reembolso con precio histórico"]} />
}
