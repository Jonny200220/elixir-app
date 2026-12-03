import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppHeader } from "@/components/layout/app-header"
import { CommandPalette } from "@/components/layout/command-palette"
import { StudioOverlays } from "@/features/appointments/components/studio-overlays"

export default function StudioLayout({ children }: LayoutProps<"/">) {
  return (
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
    </SidebarProvider>
  )
}
