import type { Metadata } from "next"
import { PendingModule } from "@/components/shared/pending-module"

export const metadata: Metadata = { title: "Promociones" }

export default function Page() {
  return <PendingModule title="Promociones" phase="fase 4 (Crecimiento)" scope={["Cupones y descuentos fijos o porcentuales", "Campañas y segmentos", "Editor de plantillas de WhatsApp (solo previsualización)"]} />
}
