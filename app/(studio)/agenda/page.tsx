import type { Metadata } from "next"
import { AgendaView } from "@/features/agenda/components/agenda-view"

export const metadata: Metadata = { title: "Agenda" }

export default function AgendaPage() {
  return (
    <div className="flex h-[calc(100svh-3.5rem)] min-h-0 flex-col">
      <AgendaView />
    </div>
  )
}
