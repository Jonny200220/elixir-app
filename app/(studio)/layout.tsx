import { Suspense } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppHeader } from "@/components/layout/app-header"
import { CommandPalette } from "@/components/layout/command-palette"
import { StudioOverlays } from "@/features/appointments/components/studio-overlays"
import { StaffGate, StaffProvider } from "@/features/auth/staff-context"
import { getStaff } from "@/lib/auth/staff"
import { LiveAgendaSync } from "@/features/realtime/live-agenda-sync"

export default function StudioLayout({ children }: LayoutProps<"/">) {
  // Not awaited: consumers read it behind Suspense so the shell still prerenders.
  const staffPromise = getStaff()
  return (
    <StaffProvider staffPromise={staffPromise}>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <AppHeader />
          <main id="contenido" className="flex min-w-0 flex-1 flex-col">
            {children}
          </main>
        </SidebarInset>
        <CommandPalette />
        <StudioOverlays />
        <LiveAgendaSync />
        <Suspense fallback={null}>
          <StaffGate />
        </Suspense>
      </SidebarProvider>
    </StaffProvider>
  )
}
